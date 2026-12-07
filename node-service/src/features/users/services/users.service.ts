// src/features/users/services/users.service.ts
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { UsersRepository } from '../repositories/users.repository';
import { UserResponseDto } from '../dtos/user-response.dto';
import { PublicUserResponseDto } from '../dtos/public-user-response.dto';
import { UpdateMyProfileDto } from '../dtos/update-my-profile.dto';
import { cleanData } from '../../../common/utils/clean-data-util';
import { PrismaErrorHandler } from '../../../common/utils/prisma-error.util';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  /**
   * Get full private profile (used by /me)
   */
  async findOne(id: string): Promise<UserResponseDto> {
    const user = await this.usersRepository.findById(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return plainToInstance(UserResponseDto, user, {
      excludeExtraneousValues: true,
    });
  }

  /**
   * Get limited public profile (used by /:id)
   */
  async findOnePublic(id: string): Promise<PublicUserResponseDto> {
    const user = await this.usersRepository.findPublicById(id);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return plainToInstance(PublicUserResponseDto, user, {
      excludeExtraneousValues: true,
    });
  }

  /**
   * Update current user profile
   */
  async update(id: string, dto: UpdateMyProfileDto): Promise<UserResponseDto> {
    const { dateOfBirth, headline, bio, ...fields } = dto;
    if (dateOfBirth && dateOfBirth > new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException('Date of birth cannot be in the future');
    }

    const cleanedData = cleanData({
      ...fields,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : dateOfBirth,
      headline: headline === '' ? null : headline,
      bio: bio === '' ? null : bio,
    });
    if (Object.keys(cleanedData).length === 0) {
      return this.findOne(id);
    }
    try {
      const updatedUser = await this.usersRepository.updateProfile(
        id,
        cleanedData,
      );

      return plainToInstance(UserResponseDto, updatedUser, {
        excludeExtraneousValues: true,
      });
    } catch (error) {
      PrismaErrorHandler.handle(error, { entity: 'User' });
    }
  }
}
