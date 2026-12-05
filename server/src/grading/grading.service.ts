import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { GRADE_SUBMISSION_JOB, GRADING_ATTEMPTS, GRADING_QUEUE, GradingJobData } from './grading.constants';
import { GradingRun, GradingRunsService } from './grading-runs.service';

export interface EnqueueGradingInput {
  submissionId: string;
  assignmentId: string;
  requirements: string[];
  /** BullMQ priority: 1 is highest; omitted means FIFO. */
  priority?: number;
}

@Injectable()
export class GradingService {
  constructor(
    @InjectQueue(GRADING_QUEUE) private readonly queue: Queue<GradingJobData>,
    private readonly runs: GradingRunsService,
  ) {}

  async enqueue(input: EnqueueGradingInput): Promise<GradingRun> {
    const run = await this.runs.createQueued(input.submissionId);
    await this.queue.add(
      GRADE_SUBMISSION_JOB,
      {
        gradingRunId: run.id,
        submissionId: input.submissionId,
        assignmentId: input.assignmentId,
        requirements: [...input.requirements].sort(),
      },
      {
        jobId: run.id,
        priority: input.priority,
        attempts: GRADING_ATTEMPTS,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    );
    return run;
  }

  async queueCounts() {
    return this.queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed', 'prioritized');
  }
}
