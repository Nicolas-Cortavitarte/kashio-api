import { Module } from '@nestjs/common';
import { UserPolicy } from './policies/user.policy';
import { UsersController } from './users.controller';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [UsersRepository, UsersService, UserPolicy],
  exports: [UsersRepository, UsersService],
})
export class UsersModule {}
