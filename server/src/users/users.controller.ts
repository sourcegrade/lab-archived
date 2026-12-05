import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { CreateUserDto, UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Get()
  find(@Query('username') username = '') {
    return this.users.findAllByUsername(username);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.users.get(id);
  }
}
