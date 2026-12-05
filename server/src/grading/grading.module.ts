import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { GRADING_QUEUE } from './grading.constants';
import { GradingController } from './grading.controller';
import { GradingRunsService } from './grading-runs.service';
import { GradingService } from './grading.service';

/** Producer side (API): stores grading runs and enqueues jobs. Processing lives in GradingWorkerModule. */
@Module({
  imports: [BullModule.registerQueue({ name: GRADING_QUEUE })],
  controllers: [GradingController],
  providers: [GradingService, GradingRunsService],
  exports: [GradingService, GradingRunsService],
})
export class GradingModule {}
