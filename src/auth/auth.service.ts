import { Injectable, UnauthorizedException } from '@nestjs/common';
import { TokenService } from '@nestjs/authentication';
import * as argon2 from 'argon2';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { UsersRepository } from '../users/users.repository';
import { LoginDto } from './dto/login.dto';
import { LoginResponseDto } from './dto/login-response.dto';

@Injectable()
export class AuthService {
  private dummyHashPromise?: Promise<string>;

  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly tokenService: TokenService,
  ) { }

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.usersRepository.findAuthRecordByEmail(dto.email);

    if (!user) {
      await this.verifyDummyHash(dto.password);
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatches = await argon2.verify(
      user.passwordHash,
      dto.password,
    );

    if (!passwordMatches || !user.isActive || user.deletedAt !== null) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const { accessToken, expiresIn } = await this.tokenService.issue(user.id, {
      method: 'password',
      claims: { role: user.role },
    });

    return {
      accessToken,
      expiresIn,
      user: UserResponseDto.fromProfile(user),
    };
  }

  private async verifyDummyHash(candidatePassword: string): Promise<void> {
    this.dummyHashPromise ??= argon2.hash('soucode-dummy-timing-guard');
    const dummyHash = await this.dummyHashPromise;
    await argon2.verify(dummyHash, candidatePassword).catch(() => false);
  }
}
