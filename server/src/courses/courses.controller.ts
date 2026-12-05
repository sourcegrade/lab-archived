import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CoursesService, CreateCourseDto } from './courses.service';

@Controller('courses')
export class CoursesController {
  constructor(private readonly courses: CoursesService) {}

  @Post()
  create(@Body() dto: CreateCourseDto) {
    return this.courses.create(dto);
  }

  @Get()
  findAll(@Query('termId') termId?: string) {
    return this.courses.findAll(termId);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.courses.get(id);
  }
}
