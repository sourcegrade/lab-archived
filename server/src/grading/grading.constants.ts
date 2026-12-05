export const GRADING_QUEUE = 'grading';
export const GRADE_SUBMISSION_JOB = 'grade-submission';

/** Maximum number of concurrently existing runners; also the BullMQ worker concurrency. */
export const MAX_RUNNERS = Number(process.env.GRADING_MAX_RUNNERS ?? 4);
/** Per-job timeout; the grader gets an AbortSignal and should stop its runner. */
export const GRADING_TIMEOUT_MS = Number(process.env.GRADING_TIMEOUT_MS ?? 10 * 60 * 1000);
export const GRADING_ATTEMPTS = Number(process.env.GRADING_ATTEMPTS ?? 3);

export interface GradingJobData {
  gradingRunId: string;
  submissionId: string;
  assignmentId: string;
  /** Sorted runner requirements of the assignment. */
  requirements: string[];
}
