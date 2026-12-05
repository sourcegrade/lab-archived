import { Job } from 'bullmq';
import { Grader } from './grader';
import { GradingJobData } from './grading.constants';
import { GradingRunsService } from './grading-runs.service';
import { GradingProcessor } from './grading.processor';
import { RunnerPoolService } from './runner-pool.service';

const result = { minPoints: 0, maxPoints: 10, achievedMinPoints: 7, achievedMaxPoints: 8, gradedRubric: {} };

function setup(grader: Grader) {
  const runs = new GradingRunsService();
  const pool = new RunnerPoolService(2);
  const processor = new GradingProcessor(runs, pool, grader);
  const run = runs.createQueued('sub-1');
  const job = (attemptsMade: number) =>
    ({
      data: { gradingRunId: run.id, submissionId: 'sub-1', assignmentId: 'a-1', requirements: ['A'] },
      attemptsMade,
      opts: { attempts: 3 },
    }) as unknown as Job<GradingJobData>;
  return { runs, pool, processor, run, job };
}

describe('GradingProcessor', () => {
  it('stores the result and frees the runner', async () => {
    const { runs, pool, processor, run, job } = setup({ grade: async () => result });
    await processor.process(job(0));
    expect(runs.get(run.id)).toMatchObject({ status: 'graded', achievedMaxPoints: 8, attempts: 1 });
    expect(pool.snapshot().every((r) => !r.busy)).toBe(true);
  });

  it('requeues on a retryable failure and fails on the last attempt', async () => {
    const { runs, pool, processor, run, job } = setup({
      grade: async () => {
        throw new Error('boom');
      },
    });
    await expect(processor.process(job(0))).rejects.toThrow('boom');
    expect(runs.get(run.id)).toMatchObject({ status: 'queued', error: 'boom' });
    await expect(processor.process(job(2))).rejects.toThrow('boom');
    expect(runs.get(run.id)).toMatchObject({ status: 'failed', attempts: 2 });
    expect(pool.snapshot().every((r) => !r.busy)).toBe(true);
  });
});
