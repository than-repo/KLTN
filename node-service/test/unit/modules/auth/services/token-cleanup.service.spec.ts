import { Logger } from '@nestjs/common';
import type { PrismaService } from 'src/core/database/prisma.service';
import { TokenCleanupService } from 'src/features/auth/services/token-cleanup.service';

jest.mock('src/core/database/prisma.service', () => ({
  PrismaService: class {},
}));

describe('TokenCleanupService', () => {
  const deleteMany = jest.fn().mockResolvedValue({ count: 2 });
  const service = new TokenCleanupService({
    refreshToken: { deleteMany },
  } as unknown as PrismaService);

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-04-01T03:00:00Z'));
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    deleteMany.mockClear();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('targets revoked tokens or tokens expired strictly more than 30 days ago', async () => {
    await service.cleanupExpiredAndRevokedTokens();
    expect(deleteMany).toHaveBeenCalledTimes(1);
    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { isRevoked: true },
          { expiresAt: { lt: new Date('2026-03-02T03:00:00Z') } },
        ],
      },
    });
  });

  it('limits aggressive cleanup to tokens expired strictly more than 90 days ago', async () => {
    await service.aggressiveCleanup();
    expect(deleteMany).toHaveBeenCalledTimes(1);
    expect(deleteMany).toHaveBeenCalledWith({
      where: { expiresAt: { lt: new Date('2026-01-01T03:00:00Z') } },
    });
  });
});
