import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { GRADER, NoopGrader } from './grader';
import { GRADING_QUEUE, MAX_RUNNERS } from './grading.constants';
import { GradingController } from './grading.controller';
import { GradingProcessor } from './grading.processor';
import { GradingRunsService } from './grading-runs.service';
import { GradingService } from './grading.service';
import { RUNNER_CAPACITY, RunnerPoolService } from './runner-pool.service';

@Module({
  imports: [BullModule.registerQueue({ name: GRADING_QUEUE })],
  controllers: [GradingController],
  providers: [
    GradingService,
    GradingRunsService,
    GradingProcessor,
    RunnerPoolService,
    { provide: RUNNER_CAPACITY, useValue: MAX_RUNNERS },
    { provide: GRADER, useClass: NoopGrader },
  ],
  exports: [GradingService, GradingRunsService],
})
export class GradingModule {}
