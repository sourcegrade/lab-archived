import { Injectable } from '@nestjs/common';
import { GradingJobData } from './grading.constants';
import { GradingResult } from './grading-runs.service';
import { Runner } from './runner-pool.service';

export const GRADER = Symbol('GRADER');

/** Executes one grading job on a runner. Replace with the real (Docker/Kubernetes) runner integration. */
export interface Grader {
  grade(job: GradingJobData, runner: Runner, signal?: AbortSignal): Promise<GradingResult>;
}

/**
 * Placeholder grader: the Kotlin hub had no grader execution yet either. It returns an
 * empty rubric so the queue, status tracking and API can be exercised end to end.
 */
@Injectable()
export class NoopGrader implements Grader {
  async grade(job: GradingJobData, runner: Runner): Promise<GradingResult> {
    return {
      minPoints: 0,
      maxPoints: 0,
      achievedMinPoints: 0,
      achievedMaxPoints: 0,
      gradedRubric: { submissionId: job.submissionId, runner: runner.id, criteria: [] },
    };
  }
}
