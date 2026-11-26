import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { loginSchema, refreshSchema, registerSchema, type LoginInput, type RegisterInput } from '@osonfan/shared';
import { Public } from '../common/auth.decorators';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { loadEnv } from '../config/env';
import { AuthService } from './auth.service';

// Resolved lazily per request (not at import time) so configuration is read after env validation.
const authLimit = () => ({ default: { limit: () => loadEnv().AUTH_RATE_LIMIT_PER_MINUTE, ttl: 60_000 } });
const schemaOf = (s: z.ZodType) => z.toJSONSchema(s, { io: 'input' }) as Record<string, unknown>;

@ApiTags('auth')
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @Throttle(authLimit())
  @ApiBody({ schema: schemaOf(registerSchema) })
  register(@Body(new ZodValidationPipe(registerSchema)) body: RegisterInput) {
    return this.auth.register(body);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle(authLimit())
  @ApiBody({ schema: schemaOf(loginSchema) })
  login(@Body(new ZodValidationPipe(loginSchema)) body: LoginInput) {
    return this.auth.login(body);
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle(authLimit())
  @ApiBody({ schema: schemaOf(refreshSchema) })
  refresh(@Body(new ZodValidationPipe(refreshSchema)) body: { refreshToken: string }) {
    return this.auth.refresh(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  @ApiBody({ schema: schemaOf(refreshSchema) })
  async logout(@Body(new ZodValidationPipe(refreshSchema)) body: { refreshToken: string }) {
    await this.auth.logout(body.refreshToken);
  }
}
