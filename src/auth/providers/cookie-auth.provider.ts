import type { ExecutionContext } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
  JwtError,
  JwtVerifier,
  type AuthenticationResult,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersRepository } from '../../users/users.repository';
import { AUTH_COOKIE_NAME, parseCookieValue } from '../auth-cookie.util';
import type { AuthenticatedUserProfile } from '../auth.types';

@Injectable()
export class CookieAuthProvider extends AuthenticationProvider<
  AuthenticatedUserProfile,
  JwtClaims
> {
  private readonly verifier: JwtVerifier;

  constructor(
    private readonly usersRepository: UsersRepository,
    configService: ConfigService,
    registry: AuthenticationRegistry,
  ) {
    super();

    const jwtSecret = configService.getOrThrow<string>('JWT_SECRET');
    this.verifier = new JwtVerifier({
      key: jwtSecret,
      issuer: 'soucode-catalog-api',
      audience: 'soucode-catalog',
    });

    registry.registerProvider(this, { order: 1 });
  }

  async authenticate(
    context: ExecutionContext,
  ): Promise<AuthenticationResult<AuthenticatedUserProfile, JwtClaims> | null> {
    const authHeader = this.header(context, 'authorization');
    if (authHeader) {
      return null;
    }

    const token = parseCookieValue(
      this.header(context, 'cookie'),
      AUTH_COOKIE_NAME,
    );
    if (!token) {
      return null;
    }

    let claims: JwtClaims;
    try {
      claims = await this.verifier.verify(token);
    } catch (error) {
      if (error instanceof JwtError) {
        throw new AuthenticationError(error.message);
      }
      throw error;
    }

    if (!claims.sub) {
      throw new AuthenticationError('unknown subject');
    }

    const user = await this.usersRepository.findActiveById(claims.sub);
    if (!user) {
      throw new AuthenticationError('unknown subject');
    }

    return { user, session: claims };
  }
}
