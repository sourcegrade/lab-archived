import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { GradingRunsService } from '../grading/grading-runs.service';
import { CreateSubmissionDto, SubmissionStatus, SubmissionsService } from './submissions.service';

@Controller('submissions')
export class SubmissionsController {
  constructor(
    private readonly submissions: SubmissionsService,
    private readonly runs: GradingRunsService,
  ) {}

  @Post()
  create(@Body() dto: CreateSubmissionDto) {
    return this.submissions.create(dto);
  }

  @Get()
  find(@Query('assignmentId') assignmentId: string, @Query('status') status: SubmissionStatus = 'ALL') {
    return this.submissions.findByAssignment(assignmentId, status);
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    return { ...(await this.submissions.get(id)), lastGradingRun: (await this.runs.lastForSubmission(id)) ?? null };
  }

  @Get(':id/grading-runs')
  async gradingRuns(@Param('id') id: string) {
    await this.submissions.get(id);
    return this.runs.findBySubmission(id);
  }

  @Post(':id/regrade')
  regrade(@Param('id') id: string) {
    return this.submissions.regrade(id);
  }
}
