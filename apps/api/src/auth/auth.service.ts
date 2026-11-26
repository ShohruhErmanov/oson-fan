import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import type { AuthTokens, AuthUser, LoginInput, RegisterInput, Role } from '@osonfan/shared';
import { ENV, type Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

const ARGON_OPTIONS: argon2.Options = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

@Injectable()
export class AuthService {
  // Used to keep login timing similar whether or not the email exists.
  private dummyHash: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject(ENV) private readonly env: Env,
  ) {
    this.dummyHash = argon2.hash('timing-equaliser-not-a-password', ARGON_OPTIONS);
  }

  hashPassword(password: string) {
    return argon2.hash(password, ARGON_OPTIONS);
  }

  /** Public self-registration always creates a STUDENT. Teachers/admins are created by admins. */
  async register(input: RegisterInput): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) throw new ConflictException('Bu email bilan foydalanuvchi allaqachon mavjud');
    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        fullName: input.fullName,
        passwordHash: await this.hashPassword(input.password),
        role: 'STUDENT',
        studentProfile: { create: {} },
      },
    });
    return { user: this.toAuthUser(user), tokens: await this.issueTokens(user) };
  }

  async login(input: LoginInput): Promise<{ user: AuthUser; tokens: AuthTokens }> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user || !user.isActive || user.deletedAt) {
      await argon2.verify(await this.dummyHash, input.password).catch(() => false);
      throw new UnauthorizedException('Email yoki parol noto‘g‘ri');
    }
    const ok = await argon2.verify(user.passwordHash, input.password).catch(() => false);
    if (!ok) throw new UnauthorizedException('Email yoki parol noto‘g‘ri');
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return { user: this.toAuthUser(user), tokens: await this.issueTokens(user) };
  }

  /** Refresh-token rotation: each refresh token works once; reuse of a revoked token revokes the whole family. */
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(refreshToken) }, include: { user: true } });
    if (!stored) throw new UnauthorizedException('Sessiya yaroqsiz');
    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      throw new UnauthorizedException('Sessiya yaroqsiz');
    }
    if (stored.expiresAt < new Date() || !stored.user.isActive || stored.user.deletedAt) {
      throw new UnauthorizedException('Sessiya muddati tugagan');
    }
    await this.prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
    return this.issueTokens(stored.user);
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { tokenHash: sha256(refreshToken), revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async issueTokens(user: { id: string; email: string; role: Role }): Promise<AuthTokens> {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, email: user.email, role: user.role, typ: 'access' },
      { secret: this.env.JWT_ACCESS_SECRET, expiresIn: this.env.JWT_ACCESS_TTL_SECONDS, algorithm: 'HS256' },
    );
    const refreshToken = randomBytes(48).toString('base64url');
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
      },
    });
    return { accessToken, refreshToken, expiresIn: this.env.JWT_ACCESS_TTL_SECONDS };
  }

  private toAuthUser(u: { id: string; email: string; fullName: string; role: Role }): AuthUser {
    return { id: u.id, email: u.email, fullName: u.fullName, role: u.role };
  }
}
