import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ConflictException, Injectable } from '@nestjs/common';
import { DomainEntity, InMemoryRepository } from '../common/in-memory.repository';

export interface User extends DomainEntity {
  email: string;
  username: string;
  displayname: string;
}

export class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  username!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  displayname?: string;
}

@Injectable()
export class UsersService {
  private readonly repo = new InMemoryRepository<User>();

  create(dto: CreateUserDto): User {
    if (this.findByUsername(dto.username)) throw new ConflictException(`Username ${dto.username} taken`);
    if (this.findByEmail(dto.email)) throw new ConflictException(`Email ${dto.email} taken`);
    // Same default as Kotlin CreateUserDto: displayname falls back to username.
    return this.repo.create({ email: dto.email, username: dto.username, displayname: dto.displayname ?? dto.username });
  }

  get(id: string): User {
    return this.repo.getById(id, 'User');
  }

  findByUsername(username: string): User | undefined {
    return this.repo.findAll((u) => u.username === username)[0];
  }

  findByEmail(email: string): User | undefined {
    return this.repo.findAll((u) => u.email === email)[0];
  }

  findAllByUsername(partial: string): User[] {
    return this.repo.findAll((u) => u.username.includes(partial));
  }
}
