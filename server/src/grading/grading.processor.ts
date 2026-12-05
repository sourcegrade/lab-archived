import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { GRADER, Grader } from './grader';
import { GRADING_QUEUE, GradingJobData, MAX_RUNNERS } from './grading.constants';
import { GradingRunsService } from './grading-runs.service';
import { RunnerPoolService } from './runner-pool.service';

@Processor(GRADING_QUEUE, { concurrency: MAX_RUNNERS })
export class GradingProcessor extends WorkerHost {
  private readonly logger = new Logger(GradingProcessor.name);

  constructor(
    private readonly runs: GradingRunsService,
    private readonly pool: RunnerPoolService,
    @Inject(GRADER) private readonly grader: Grader,
  ) {
    super();
  }

  async process(job: Job<GradingJobData>): Promise<void> {
    const { gradingRunId } = job.data;
    await this.runs.markRunning(gradingRunId);
    const runner = this.pool.acquire(job.data.requirements);
    const started = Date.now();
    try {
      const result = await this.grader.grade(job.data, runner);
      await this.runs.complete(gradingRunId, result, Date.now() - started);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const final = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      this.logger.warn(`Grading run ${gradingRunId} failed (final=${final}): ${message}`);
      await this.runs.fail(gradingRunId, message, final);
      throw e;
    } finally {
      this.pool.release(runner);
    }
  }
}
