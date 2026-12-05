import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CreateTermDto, TermsService } from './terms.service';

@Controller('terms')
export class TermsController {
  constructor(private readonly terms: TermsService) {}

  @Post()
  create(@Body() dto: CreateTermDto) {
    return this.terms.create(dto);
  }

  @Get()
  find(@Query('matcher') matcher = 'All') {
    return this.terms.match(matcher);
  }
}
