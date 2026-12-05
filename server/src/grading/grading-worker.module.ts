import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, Module, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import { GRADER, NoopGrader } from './grader';
import { GRADING_QUEUE, GRADING_TIMEOUT_MS, MAX_RUNNERS } from './grading.constants';
import { GradingProcessor } from './grading.processor';
import { GradingModule } from './grading.module';
import { RUNNER_CAPACITY, RunnerPoolService } from './runner-pool.service';

/** Caps active grading jobs across all worker processes, not just per process. */
@Injectable()
export class GlobalConcurrency implements OnModuleInit {
  private readonly logger = new Logger(GlobalConcurrency.name);

  constructor(@InjectQueue(GRADING_QUEUE) private readonly queue: Queue) {}

  async onModuleInit() {
    await this.queue.setGlobalConcurrency(MAX_RUNNERS);
    this.logger.log(`Global grading concurrency set to ${MAX_RUNNERS}`);
  }
}

/** Consumer side (Operator role): runs as its own process via worker.ts. */
@Module({
  // GradingModule supplies GradingRunsService (shared instance when run inline, e.g. in tests).
  imports: [BullModule.registerQueue({ name: GRADING_QUEUE }), GradingModule],
  providers: [
    GradingProcessor,
    RunnerPoolService,
    GlobalConcurrency,
    { provide: RUNNER_CAPACITY, useValue: MAX_RUNNERS },
    { provide: GRADER, useClass: NoopGrader },
    { provide: 'GRADING_TIMEOUT_MS', useValue: GRADING_TIMEOUT_MS },
  ],
})
export class GradingWorkerModule {}
