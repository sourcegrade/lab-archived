import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AssignmentsService, CreateAssignmentDto } from './assignments.service';

@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Post()
  create(@Body() dto: CreateAssignmentDto) {
    return this.assignments.create(dto);
  }

  @Get()
  find(@Query('courseId') courseId?: string, @Query('name') name = '') {
    return courseId ? this.assignments.findAllByCourse(courseId) : this.assignments.findAllByName(name);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.assignments.get(id);
  }
}
