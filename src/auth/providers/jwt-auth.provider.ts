import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import { UsersRepository } from '../../users/users.repository';
import type { AuthenticatedUserProfile } from '../auth.types';

@Injectable()
export class JwtAuthProvider extends JwtBearerProvider<AuthenticatedUserProfile> {
  constructor(
    private readonly usersRepository: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate(
    claims: JwtClaims,
  ): Promise<AuthenticatedUserProfile | null> {
    if (!claims.sub) {
      return Promise.resolve(null);
    }

    return this.usersRepository.findActiveById(claims.sub);
  }
}
