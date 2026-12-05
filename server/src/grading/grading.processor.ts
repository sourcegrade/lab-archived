import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { Job, UnrecoverableError } from 'bullmq';
import { GRADER, Grader } from './grader';
import { GRADING_QUEUE, GRADING_TIMEOUT_MS, GradingJobData, MAX_RUNNERS } from './grading.constants';
import { GradingRun, GradingRunsService } from './grading-runs.service';
import { Runner, RunnerPoolService } from './runner-pool.service';

@Processor(GRADING_QUEUE, { concurrency: MAX_RUNNERS })
export class GradingProcessor extends WorkerHost {
  private readonly logger = new Logger(GradingProcessor.name);

  constructor(
    private readonly runs: GradingRunsService,
    private readonly pool: RunnerPoolService,
    @Inject(GRADER) private readonly grader: Grader,
    @Inject('GRADING_TIMEOUT_MS') private readonly timeoutMs: number = GRADING_TIMEOUT_MS,
  ) {
    super();
  }

  async process(job: Job<GradingJobData>): Promise<void> {
    const { gradingRunId } = job.data;
    let run: GradingRun;
    try {
      run = await this.runs.get(gradingRunId);
    } catch {
      // No retries: the run is gone, retrying cannot help.
      throw new UnrecoverableError(`Grading run ${gradingRunId} missing`);
    }
    // Idempotent for stalled re-runs: a run that was already graded is not graded again.
    if (run.status === 'graded') return;

    let runner: Runner | undefined;
    const started = Date.now();
    try {
      await this.runs.markRunning(gradingRunId, job.attemptsMade + 1);
      runner = this.pool.acquire(job.data.requirements);
      const signal = AbortSignal.timeout(this.timeoutMs);
      const result = await Promise.race([
        this.grader.grade(job.data, runner, signal),
        new Promise<never>((_, reject) =>
          signal.addEventListener('abort', () => reject(new Error(`Grading timed out after ${this.timeoutMs} ms`))),
        ),
      ]);
      await this.runs.complete(gradingRunId, result, Date.now() - started);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const final = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      this.logger.warn(`Grading run ${gradingRunId} failed (final=${final}): ${message}`);
      await this.runs.fail(gradingRunId, message, final);
      throw e;
    } finally {
      if (runner) this.pool.release(runner);
    }
  }
}
