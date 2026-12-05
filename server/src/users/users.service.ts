import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ConflictException, Injectable } from '@nestjs/common';
import { DomainEntity, Repository } from '../common/in-memory.repository';
import { RepositoryFactory } from '../common/persistence.module';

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
  private readonly repo: Repository<User>;

  constructor(repositories: RepositoryFactory) {
    this.repo = repositories.create<User>('user');
  }

  async create(dto: CreateUserDto): Promise<User> {
    if (await this.findByUsername(dto.username)) throw new ConflictException(`Username ${dto.username} taken`);
    if (await this.findByEmail(dto.email)) throw new ConflictException(`Email ${dto.email} taken`);
    // Same default as Kotlin CreateUserDto: displayname falls back to username.
    return this.repo.create({ email: dto.email, username: dto.username, displayname: dto.displayname ?? dto.username });
  }

  get(id: string): Promise<User> {
    return this.repo.getById(id, 'User');
  }

  async findByUsername(username: string): Promise<User | undefined> {
    return (await this.repo.findAll({ username }))[0];
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return (await this.repo.findAll({ email }))[0];
  }

  async findAllByUsername(partial: string): Promise<User[]> {
    return (await this.repo.findAll()).filter((u) => u.username.includes(partial));
  }
}
