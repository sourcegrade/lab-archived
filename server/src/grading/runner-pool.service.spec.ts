import { RunnerPoolService } from './runner-pool.service';

describe('RunnerPoolService', () => {
  it('reuses an idle compatible runner', () => {
    const pool = new RunnerPoolService(2);
    const a = pool.acquire(['A']);
    pool.release(a);
    expect(pool.acquire(['A']).id).toBe(a.id);
    expect(pool.snapshot()).toHaveLength(1);
  });

  it('treats requirement order as irrelevant', () => {
    const pool = new RunnerPoolService(2);
    const r = pool.acquire(['y', 'x']);
    pool.release(r);
    expect(pool.acquire(['x', 'y']).id).toBe(r.id);
  });

  it('reproduces the operator queue example from the thesis', () => {
    // Capacity 4; Runner 1 (A) idle, Runner 2 (A) busy.
    const pool = new RunnerPoolService(4);
    const runner1 = pool.acquire(['A']);
    pool.acquire(['A']); // runner 2 stays busy
    pool.release(runner1);

    const job1 = pool.acquire(['B']); // no compatible runner -> spawn B
    const job2 = pool.acquire(['A']); // Runner 1 is idle and compatible
    const job3 = pool.acquire(['A']); // spawn one more A

    expect(job2.id).toBe(runner1.id);
    expect(job1.requirements).toBe('B');
    expect(job3.id).not.toBe(runner1.id);
    expect(pool.snapshot()).toHaveLength(4);
    // Jobs 4 and 5 wait: no idle runner and no capacity left.
    expect(() => pool.acquire(['A'])).toThrow();
  });

  it('replaces an idle incompatible runner at full capacity', () => {
    const pool = new RunnerPoolService(1);
    const a = pool.acquire(['A']);
    pool.release(a);
    const b = pool.acquire(['B']);
    expect(b.requirements).toBe('B');
    expect(pool.snapshot().map((r) => r.id)).toEqual([b.id]);
  });
});
