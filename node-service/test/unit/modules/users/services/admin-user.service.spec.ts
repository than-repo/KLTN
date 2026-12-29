import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UserRole } from 'generated/prisma/enums';
import type { IAdminUsersRepository } from 'src/features/users/interfaces/admin-users.repository.interface';
import type { UserSelectResult } from 'src/features/users/interfaces/user-select-result.interface';
import { AdminUsersService } from 'src/features/users/services/admin-user.service';

jest.mock('bcrypt', () => ({ hash: jest.fn() }));

const admin: UserSelectResult = {
  id: 'admin',
  fullName: 'Ada Lee',
  email: 'ada@example.com',
  role: UserRole.ADMIN,
  phoneNumber: null,
  dateOfBirth: null,
  gender: null,
  avatarUrl: null,
  headline: null,
  bio: null,
  isActive: true,
  emailVerified: true,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  lastLoginAt: null,
};

describe('AdminUsersService', () => {
  let repository: {
    [K in keyof IAdminUsersRepository]: jest.MockedFunction<
      IAdminUsersRepository[K]
    >;
  };
  let service: AdminUsersService;
  beforeEach(() => {
    jest.clearAllMocks();
    repository = {
      findById: jest.fn().mockResolvedValue(admin),
      findByEmail: jest.fn(),
      createUser: jest.fn(),
      updateUser: jest.fn(),
      countActiveAdmins: jest.fn(),
      deactivateUser: jest.fn(),
      findAll: jest.fn(),
    };
    service = new AdminUsersService(
      repository,
      new ConfigService({ PASSWORD_SALT_ROUNDS: '12' }),
    );
  });

  it.each([{ role: UserRole.LEARNER }, { isActive: false }])(
    'blocks self changes to %p',
    async (change) => {
      await expect(
        service.updateUser(admin.id, change, admin.id),
      ).rejects.toThrow(ForbiddenException);
      expect(repository.updateUser).not.toHaveBeenCalled();
    },
  );

  it('prevents self deactivation through the dedicated endpoint', async () => {
    await expect(service.deactivateUser(admin.id, admin.id)).rejects.toThrow(
      ForbiddenException,
    );
    expect(repository.deactivateUser).not.toHaveBeenCalled();
  });

  it('rejects updates to missing users before attempting a write', async () => {
    repository.findById.mockResolvedValue(null);
    await expect(
      service.updateUser('missing', { isActive: false }, admin.id),
    ).rejects.toThrow(NotFoundException);
    expect(repository.updateUser).not.toHaveBeenCalled();
  });

  it('protects the last active administrator during updates', async () => {
    repository.countActiveAdmins.mockResolvedValue(1);
    await expect(
      service.updateUser(admin.id, { isActive: false }, 'other'),
    ).rejects.toThrow(ForbiddenException);
    expect(repository.updateUser).not.toHaveBeenCalled();
  });

  it('preserves an explicit false when another administrator remains', async () => {
    repository.countActiveAdmins.mockResolvedValue(2);
    repository.updateUser.mockResolvedValue({ ...admin, isActive: false });
    await expect(
      service.updateUser(admin.id, { isActive: false }, 'other'),
    ).resolves.toMatchObject({ id: admin.id, isActive: false });
    expect(repository.updateUser).toHaveBeenCalledWith(admin.id, {
      isActive: false,
    });
  });

  it('checks the normalized email before updating a profile', async () => {
    repository.findByEmail.mockResolvedValue({
      ...admin,
      id: 'other',
      email: 'used@example.com',
    });
    await expect(
      service.updateUser(admin.id, { email: ' Used@Example.com ' }, admin.id),
    ).rejects.toThrow(ConflictException);
    expect(repository.findByEmail).toHaveBeenCalledWith('used@example.com');
    expect(repository.updateUser).not.toHaveBeenCalled();
  });

  it('allows a password change without storing plaintext or rechecking the same email', async () => {
    (bcrypt.hash as jest.Mock).mockResolvedValue('new-hash');
    repository.updateUser.mockResolvedValue(admin);
    const result = await service.updateUser(
      admin.id,
      { email: admin.email.toUpperCase(), password: 'NewPass1!' },
      admin.id,
    );
    expect(repository.findByEmail).not.toHaveBeenCalled();
    expect(bcrypt.hash).toHaveBeenCalledWith('NewPass1!', 12);
    expect(repository.updateUser).toHaveBeenCalledWith(admin.id, {
      email: admin.email,
      passwordHash: 'new-hash',
    });
    expect(result).not.toHaveProperty('passwordHash');
  });

  it('excludes internal fields from the user detail response', async () => {
    const record = { ...admin, passwordHash: 'private', identities: [] };
    repository.findById.mockResolvedValue(record);
    const result = await service.findOne(admin.id);
    expect(result).toMatchObject({
      id: admin.id,
      role: admin.role,
      email: admin.email,
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('identities');
  });

  it('trims search terms, converts page to offset and rounds up partial pages', async () => {
    repository.findAll.mockResolvedValue({ users: [admin], total: 21 });
    const result = await service.findAll({
      page: 3,
      limit: 10,
      search: '  Ada  ',
      isActive: true,
    });
    expect(repository.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 20,
        take: 10,
        search: 'Ada',
        isActive: true,
      }),
    );
    expect(result.meta).toEqual({
      page: 3,
      limit: 10,
      total: 21,
      totalPages: 3,
    });
  });
});
