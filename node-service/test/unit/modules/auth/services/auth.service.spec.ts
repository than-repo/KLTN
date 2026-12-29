import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserRole } from 'generated/prisma/enums';
import type { AuthRepository } from 'src/features/auth/repositories/auth.repository';
import { AuthService } from 'src/features/auth/services/auth.service';

jest.mock('bcrypt', () => ({ hash: jest.fn(), compare: jest.fn() }));
jest.mock('src/features/auth/repositories/auth.repository', () => ({
  AuthRepository: class {},
}));

const now = new Date('2026-02-01T00:00:00Z');
const profile = {
  id: 'learner',
  fullName: 'Ada Lee',
  email: 'ada@example.com',
  role: UserRole.LEARNER,
};
const credentials = { email: profile.email, password: 'Example1!' };
const user = {
  ...profile,
  isActive: true,
  passwordHash: 'hash',
  identities: [],
  phoneNumber: null,
  dateOfBirth: null,
  gender: null,
  avatarUrl: null,
  headline: null,
  bio: null,
  emailVerified: true,
  createdAt: now,
  updatedAt: now,
  lastLoginAt: null,
};
const session = {
  id: 'session',
  userId: user.id,
  user,
  tokenHash: 'stored-hash',
  isRevoked: false,
  deviceInfo: 'browser',
  ipAddress: '192.0.2.1',
  createdAt: now,
  expiresAt: new Date('2026-02-02T00:00:00Z'),
};
const replacement = { refreshToken: 'fresh', refreshTokenId: 'next-session' };
const response = {
  user: profile,
  accessToken: 'access',
  refreshToken: 'fresh',
};

function setup(duration = '2h') {
  const repository: jest.Mocked<
    Pick<
      AuthRepository,
      | 'findUserByEmailWithIdentities'
      | 'createLocalUser'
      | 'createRefreshToken'
      | 'findRefreshTokenByToken'
      | 'rotateRefreshToken'
      | 'revokeToken'
      | 'findUserById'
    >
  > = {
    findUserByEmailWithIdentities: jest.fn().mockResolvedValue(user),
    createLocalUser: jest.fn().mockResolvedValue(user),
    createRefreshToken: jest.fn().mockResolvedValue(replacement),
    findRefreshTokenByToken: jest.fn().mockResolvedValue(session),
    rotateRefreshToken: jest.fn().mockResolvedValue(replacement),
    revokeToken: jest.fn(),
    findUserById: jest.fn(),
  };
  const sign = jest.fn().mockReturnValue('access');
  const config = new ConfigService({
    PASSWORD_SALT_ROUNDS: '12',
    REFRESH_TOKEN_EXPIRES_IN: duration,
  });
  const service = new AuthService(
    repository as unknown as AuthRepository,
    { sign } as unknown as JwtService,
    config,
  );
  return { service, repository, sign };
}

describe('AuthService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
    jest.clearAllMocks();
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hash');
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('rejects an existing email before hashing or creating an account', async () => {
    const { service, repository } = setup();
    await expect(
      service.register({ ...credentials, fullName: profile.fullName }),
    ).rejects.toThrow(ConflictException);
    expect(bcrypt.hash).not.toHaveBeenCalled();
    expect(repository.createLocalUser).not.toHaveBeenCalled();
  });

  it('registers with a hash and returns only the public profile and tokens', async () => {
    const { service, repository } = setup();
    repository.findUserByEmailWithIdentities.mockResolvedValue(null);
    await expect(
      service.register({ ...credentials, fullName: profile.fullName }),
    ).resolves.toEqual(response);
    expect(bcrypt.hash).toHaveBeenCalledWith(credentials.password, 12);
    expect(repository.createLocalUser).toHaveBeenCalledWith({
      email: profile.email,
      fullName: profile.fullName,
      passwordHash: 'hash',
    });
  });

  it.each([
    ['missing account', null],
    ['inactive account', { ...user, isActive: false }],
    ['no local password', { ...user, passwordHash: null }],
  ] as const)(
    'rejects login for %s without comparing passwords',
    async (_, account) => {
      const { service, repository, sign } = setup();
      repository.findUserByEmailWithIdentities.mockResolvedValue(account);
      await expect(service.login(credentials)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(sign).not.toHaveBeenCalled();
      expect(repository.createRefreshToken).not.toHaveBeenCalled();
    },
  );

  it('does not start a session for an incorrect password', async () => {
    const { service, repository, sign } = setup();
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    await expect(service.login(credentials)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(sign).not.toHaveBeenCalled();
    expect(repository.createRefreshToken).not.toHaveBeenCalled();
  });

  it('signs the authenticated identity and creates a session with the configured lifetime', async () => {
    const { service, repository, sign } = setup();
    await expect(service.login(credentials)).resolves.toEqual(response);
    expect(repository.findUserByEmailWithIdentities).toHaveBeenCalledWith(
      profile.email,
    );
    expect(bcrypt.compare).toHaveBeenCalledWith(
      credentials.password,
      user.passwordHash,
    );
    expect(sign).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
    expect(repository.createRefreshToken).toHaveBeenCalledWith({
      userId: user.id,
      expiresAt: new Date('2026-02-01T02:00:00Z'),
    });
  });

  it('rechecks the Google account status before issuing a session', async () => {
    const { service, repository, sign } = setup();
    repository.findUserById.mockResolvedValue({ ...user, isActive: false });
    await expect(
      service.googleLogin({ sub: user.id, email: user.email, role: user.role }),
    ).rejects.toThrow(UnauthorizedException);
    expect(sign).not.toHaveBeenCalled();
  });

  it('returns just the ID and role for a media session without rotating it', async () => {
    const { service, repository } = setup();
    await expect(service.getSessionPrincipal('old')).resolves.toEqual({
      id: user.id,
      role: user.role,
    });
    expect(repository.findRefreshTokenByToken).toHaveBeenCalledWith('old');
    expect(repository.rotateRefreshToken).not.toHaveBeenCalled();
  });

  it.each([undefined, ''])(
    'rejects a missing token (%p) before lookup',
    async (token) => {
      const { service, repository } = setup();
      await expect(service.getSessionPrincipal(token)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.refreshToken(token)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(repository.findRefreshTokenByToken).not.toHaveBeenCalled();
    },
  );

  it.each([null, { ...session, user: { ...user, isActive: false } }])(
    'denies missing or inactive sessions (case %#)',
    async (record) => {
      const { service, repository, sign } = setup();
      repository.findRefreshTokenByToken.mockResolvedValue(record);
      await expect(service.getSessionPrincipal('old')).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(service.refreshToken('old')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(sign).not.toHaveBeenCalled();
      expect(repository.rotateRefreshToken).not.toHaveBeenCalled();
    },
  );

  it('rotates the current session and preserves device metadata', async () => {
    const { service, repository } = setup('7d');
    await expect(service.refreshToken('old')).resolves.toEqual(response);
    expect(repository.findRefreshTokenByToken).toHaveBeenCalledWith('old');
    expect(repository.rotateRefreshToken).toHaveBeenCalledWith(session.id, {
      userId: user.id,
      expiresAt: new Date('2026-02-08T00:00:00Z'),
      deviceInfo: session.deviceInfo,
      ipAddress: session.ipAddress,
    });
    expect(repository.createRefreshToken).not.toHaveBeenCalled();
  });

  it.each(['0s', '3weeks'])(
    'does not rotate for invalid lifetime %s',
    async (duration) => {
      const { service, repository } = setup(duration);
      await expect(service.refreshToken('old')).rejects.toThrow(
        /REFRESH_TOKEN_EXPIRES_IN/,
      );
      expect(repository.rotateRefreshToken).not.toHaveBeenCalled();
    },
  );

  it('keeps the old session when signing fails', async () => {
    const { service, repository, sign } = setup();
    const failure = new Error('Signing failed');
    sign.mockImplementation(() => {
      throw failure;
    });
    await expect(service.refreshToken('old')).rejects.toBe(failure);
    expect(repository.rotateRefreshToken).not.toHaveBeenCalled();
  });

  it('withholds the signed token when another request wins rotation', async () => {
    const { service, repository, sign } = setup();
    repository.rotateRefreshToken.mockResolvedValue(null);
    await expect(service.refreshToken('old')).rejects.toThrow(
      UnauthorizedException,
    );
    expect(sign).toHaveBeenCalledTimes(1);
    expect(repository.rotateRefreshToken).toHaveBeenCalledTimes(1);
  });

  it('revokes the matching session once and tolerates repeated logout', async () => {
    const { service, repository } = setup();
    await service.logout('old');
    repository.findRefreshTokenByToken.mockResolvedValue(null);
    await expect(service.logout('old')).resolves.toEqual({
      message: 'Logged out successfully',
    });
    expect(repository.revokeToken).toHaveBeenCalledTimes(1);
    expect(repository.revokeToken).toHaveBeenCalledWith(session.id);
  });
});
