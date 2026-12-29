import { ConfigService } from '@nestjs/config';
import { UserRole } from 'generated/prisma/enums';
import type { PrismaService } from 'src/core/database/prisma.service';
import { UsersRepository } from 'src/features/users/repositories/users.repository';

describe('UsersRepository admin user search', () => {
  it('applies the same filters to the result page and its count', async () => {
    const user = {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(12),
    };
    const repository = new UsersRepository(
      { user } as unknown as PrismaService,
      new ConfigService({ PASSWORD_SALT_ROUNDS: '10' }),
    );
    const createdAfter = new Date('2026-01-01T00:00:00Z');
    const createdBefore = new Date('2026-02-01T00:00:00Z');

    const result = await repository.findAll({
      skip: 10,
      take: 5,
      role: UserRole.LEARNER,
      search: 'learner',
      isActive: false,
      emailVerified: false,
      createdAfter,
      createdBefore,
      sortBy: 'lastLoginAt',
      sortOrder: 'asc',
    });

    const where = {
      role: UserRole.LEARNER,
      isActive: false,
      emailVerified: false,
      createdAt: { gte: createdAfter, lte: createdBefore },
      OR: [
        { fullName: { contains: 'learner' } },
        { email: { contains: 'learner' } },
        { phoneNumber: { contains: 'learner' } },
      ],
    };
    expect(user.findMany).toHaveBeenCalledWith({
      where,
      skip: 10,
      take: 5,
      orderBy: { lastLoginAt: 'asc' },
      select: expect.objectContaining({ id: true }) as unknown,
    });
    expect(user.count).toHaveBeenCalledWith({ where });
    expect(result).toEqual({ users: [], total: 12 });
  });
});
