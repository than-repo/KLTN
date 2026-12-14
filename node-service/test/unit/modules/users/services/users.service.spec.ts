jest.mock(
  'generated/prisma/enums',
  () =>
    jest.requireActual<typeof import('generated/prisma/enums')>(
      '../../../../../generated/prisma/enums',
    ),
  { virtual: true },
);
jest.mock(
  'generated/prisma/client',
  () => ({ PrismaClient: class {}, Prisma: {} }),
  { virtual: true },
);

import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { UpdateMyProfileDto } from '../../../../../src/features/users/dtos/update-my-profile.dto';
import type { UsersRepository } from '../../../../../src/features/users/repositories/users.repository';
import { UsersService } from '../../../../../src/features/users/services/users.service';

describe('Self-service profile', () => {
  const pipe = new ValidationPipe({
    transform: true,
    transformOptions: { enableImplicitConversion: true },
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  const userId = 'profile-owner';
  const profile = {
    id: userId,
    fullName: 'Test Name',
    role: 'INSTRUCTOR',
    bio: 'My teaching background',
    headline: 'Software engineer',
    email: 'owner@example.com',
    dateOfBirth: new Date('1995-05-12'),
    gender: 'OTHER',
    phoneNumber: '0987654321',
  };
  const updateProfile = jest.fn();
  const findPublicById = jest.fn();
  const service = new UsersService({
    updateProfile,
    findPublicById,
  } as unknown as UsersRepository);

  function validate(
    input: Record<string, unknown>,
  ): Promise<UpdateMyProfileDto> {
    return pipe.transform(input, {
      type: 'body',
      metatype: UpdateMyProfileDto,
    });
  }

  beforeEach(() => {
    jest.resetAllMocks();
    updateProfile.mockResolvedValue(profile);
    findPublicById.mockResolvedValue(profile);
  });

  it('persists explicit clears while omitting fields that were not supplied', async () => {
    await service.update(
      userId,
      await validate({
        dateOfBirth: null,
        phoneNumber: null,
        fullName: ' New Name ',
      }),
    );

    expect(updateProfile).toHaveBeenCalledWith(userId, {
      dateOfBirth: null,
      phoneNumber: null,
      fullName: 'New Name',
    });
  });

  it('trims public text and clears a blank bio', async () => {
    await service.update(
      userId,
      await validate({ headline: ' Software engineer ', bio: '  ' }),
    );

    expect(updateProfile).toHaveBeenCalledWith(userId, {
      headline: 'Software engineer',
      bio: null,
    });
  });

  it.each(['email', 'password', 'role', 'isActive', 'emailVerified'])(
    'rejects changes to %s',
    async (field) => {
      await expect(validate({ [field]: 'new value' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    },
  );

  it.each(['2025-02-29', '2024-02-29T00:00:00Z'])(
    'rejects invalid date-only input %s',
    async (dateOfBirth) => {
      await expect(validate({ dateOfBirth })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    },
  );

  it('returns public text without personal information', async () => {
    const data = await service.findOnePublic(userId);

    expect(data).toMatchObject({
      bio: profile.bio,
      headline: profile.headline,
    });
    for (const field of ['email', 'dateOfBirth', 'gender', 'phoneNumber']) {
      expect(data).not.toHaveProperty(field);
    }
  });
});
