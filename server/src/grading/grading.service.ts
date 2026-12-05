import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { randomUUID } from 'node:crypto';
import { GRADE_SUBMISSION_JOB, GRADING_ATTEMPTS, GRADING_QUEUE, GradingJobData } from './grading.constants';
import { GradingRun, GradingRunsService } from './grading-runs.service';

export interface EnqueueGradingInput {
  submissionId: string;
  assignmentId: string;
  requirements: string[];
  /** BullMQ priority: 1 is highest; omitted means FIFO. */
  priority?: number;
}

/** Interval of the reconcile loop and minimum age of a queued run before it is re-added. */
export const RECONCILE_INTERVAL_MS = Number(process.env.GRADING_RECONCILE_MS ?? 60_000);
export const RECONCILE_LOCK_KEY = 'yougrade:grading:reconcile-lock';
export const RECONCILE_MIN_AGE_MS = Number(process.env.GRADING_RECONCILE_MIN_AGE_MS ?? 30_000);

@Injectable()
export class GradingService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(GradingService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectQueue(GRADING_QUEUE) private readonly queue: Queue<GradingJobData>,
    private readonly runs: GradingRunsService,
  ) {}

  /**
   * Stores the run, then adds the job. If Redis is unavailable the run stays `queued`
   * and the reconcile loop adds the job later, so a stored run always gets a job.
   */
  async enqueue(input: EnqueueGradingInput): Promise<GradingRun> {
    const run = await this.runs.createQueued(input.submissionId);
    try {
      await this.addJob(run, input.assignmentId, input.requirements, input.priority);
    } catch (e) {
      this.logger.warn(`Queue unavailable for run ${run.id}, reconcile will retry: ${e instanceof Error ? e.message : e}`);
    }
    return run;
  }

  private async addJob(run: GradingRun, assignmentId: string, requirements: string[], priority?: number) {
    await this.queue.add(
      GRADE_SUBMISSION_JOB,
      { gradingRunId: run.id, submissionId: run.submissionId, assignmentId, requirements: [...requirements].sort() },
      {
        // Deterministic id: adding the same run twice (enqueue + reconcile, retries) is a no-op in BullMQ.
        jobId: run.jobId,
        // At most one pending grading job per submission.
        deduplication: { id: `submission-${run.submissionId}` },
        priority,
        attempts: GRADING_ATTEMPTS,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
  }

  /**
   * Re-adds jobs for runs that are `queued` but have no job in Redis (failed add, Redis data loss).
   * `resolveJobData` supplies assignment id and requirements for a submission.
   */
  async reconcile(now = new Date()): Promise<number> {
    let readded = 0;
    for (const run of await this.runs.findQueued()) {
      if (!run.jobId || now.getTime() - run.createdUtc.getTime() < RECONCILE_MIN_AGE_MS) continue;
      if (await this.queue.getJob(run.jobId)) continue;
      const data = await this.resolveJobData?.(run.submissionId);
      if (!data) continue;
      await this.addJob(run, data.assignmentId, data.requirements);
      readded++;
    }
    if (readded) this.logger.log(`Reconcile re-added ${readded} grading job(s)`);
    return readded;
  }

  /**
   * Leader lock in Redis (SET NX PX): only the process holding the lock reconciles in this
   * interval, so several API replicas do not re-add jobs concurrently.
   */
  async reconcileIfLeader(): Promise<number | undefined> {
    const client = await this.queue.client;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const acquired = await (client as any).set(RECONCILE_LOCK_KEY, this.instanceId, 'PX', Math.max(RECONCILE_INTERVAL_MS - 1000, 1000), 'NX');
    if (acquired !== 'OK') return undefined;
    return this.reconcile();
  }

  private readonly instanceId = randomUUID();

  /** Set by the submissions module (avoids a circular module import). */
  resolveJobData?: (submissionId: string) => Promise<{ assignmentId: string; requirements: string[] } | undefined>;

  onApplicationBootstrap() {
    if (RECONCILE_INTERVAL_MS <= 0) return;
    const tick = () =>
      this.reconcileIfLeader().catch((e) => this.logger.warn(`Reconcile failed: ${e?.message ?? e}`));
    void tick();
    this.timer = setInterval(tick, RECONCILE_INTERVAL_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async queueCounts() {
    return this.queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed', 'prioritized');
  }
}
