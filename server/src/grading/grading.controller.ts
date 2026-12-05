import { Controller, Get, Param } from '@nestjs/common';
import { GradingRunsService } from './grading-runs.service';
import { GradingService } from './grading.service';
import { RunnerPoolService } from './runner-pool.service';

@Controller('grading')
export class GradingController {
  constructor(
    private readonly grading: GradingService,
    private readonly runs: GradingRunsService,
    private readonly pool: RunnerPoolService,
  ) {}

  @Get('queue')
  async queue() {
    return { counts: await this.grading.queueCounts(), runners: this.pool.snapshot() };
  }

  @Get('runs/:id')
  run(@Param('id') id: string) {
    return this.runs.get(id);
  }
}
