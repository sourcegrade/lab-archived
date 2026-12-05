import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { MAX_RUNNERS } from './grading.constants';

export interface Runner {
  id: string;
  requirements: string;
  busy: boolean;
}

export const RUNNER_CAPACITY = Symbol('RUNNER_CAPACITY');

export const requirementsKey = (requirements: string[]): string => [...requirements].sort().join(',');

/**
 * Runner bookkeeping of the Operator as described in the thesis (methods chapter):
 * a job reuses an idle runner with the same requirements; otherwise a new runner is
 * spawned while capacity is left; at full capacity an idle incompatible runner is
 * destroyed and replaced. Ordering, priorities, persistence and retries of the jobs
 * themselves are BullMQ's job; the worker concurrency equals the capacity, so an
 * acquire always finds a free slot or an idle runner.
 */
@Injectable()
export class RunnerPoolService {
  private readonly logger = new Logger(RunnerPoolService.name);
  private readonly runners = new Map<string, Runner>();

  constructor(@Inject(RUNNER_CAPACITY) private readonly capacity: number = MAX_RUNNERS) {}

  acquire(requirements: string[]): Runner {
    const key = requirementsKey(requirements);
    const all = [...this.runners.values()];
    const reusable = all.find((r) => !r.busy && r.requirements === key);
    if (reusable) {
      reusable.busy = true;
      return reusable;
    }
    if (all.length >= this.capacity) {
      const victim = all.find((r) => !r.busy);
      if (!victim) throw new Error('No runner capacity left (worker concurrency exceeds capacity)');
      this.logger.debug(`Destroying idle runner ${victim.id} [${victim.requirements}]`);
      this.runners.delete(victim.id);
    }
    const runner: Runner = { id: randomUUID(), requirements: key, busy: true };
    this.logger.debug(`Spawning runner ${runner.id} [${key}]`);
    this.runners.set(runner.id, runner);
    return runner;
  }

  release(runner: Runner): void {
    const known = this.runners.get(runner.id);
    if (known) known.busy = false;
  }

  snapshot(): Runner[] {
    return [...this.runners.values()].map((r) => ({ ...r }));
  }
}
