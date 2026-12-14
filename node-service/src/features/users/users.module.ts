//src\features\users\users.module.ts
import { Module } from '@nestjs/common';
import { UsersService } from './services/users.service';
import { AdminUsersService } from './services/admin-user.service';
import { UsersRepository } from './repositories/users.repository';
import { AdminUsersController } from './controllers/admin-users.controller';
import { AuthModule } from '../auth/auth.module';
import { UsersController } from './controllers/users.controller';
import { ADMIN_USERS_REPOSITORY } from './repositories/admin-users.repository.token';

@Module({
  imports: [AuthModule],
  exports: [UsersService],

  providers: [
    UsersService,
    AdminUsersService,
    UsersRepository,
    { provide: ADMIN_USERS_REPOSITORY, useExisting: UsersRepository },
  ],
  controllers: [AdminUsersController, UsersController],
})
export class UsersModule {}
