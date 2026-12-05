import { Controller, Get, Param } from '@nestjs/common';
import { GradingRunsService } from './grading-runs.service';
import { GradingService } from './grading.service';

@Controller('grading')
export class GradingController {
  constructor(
    private readonly grading: GradingService,
    private readonly runs: GradingRunsService,
  ) {}

  @Get('queue')
  async queue() {
    // Runners live in the worker process; the API only reports queue counts.
    return { counts: await this.grading.queueCounts() };
  }

  @Get('runs/:id')
  run(@Param('id') id: string) {
    return this.runs.get(id);
  }
}
