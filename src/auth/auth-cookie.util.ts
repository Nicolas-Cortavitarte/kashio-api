import type { ConfigService } from '@nestjs/config';
import type { CookieOptions } from 'express';

export const AUTH_COOKIE_NAME = 'soucode_access_token';

export function parseCookieValue(
  cookieHeader: string | string[] | undefined,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  const raw = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  const parts = raw.split(';');

  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) {
      continue;
    }

    const key = part.slice(0, eqIndex).trim();
    if (key === name) {
      const value = part.slice(eqIndex + 1).trim();
      return value ? decodeURIComponent(value) : undefined;
    }
  }

  return undefined;
}

export function getAuthCookieOptions(
  configService: ConfigService,
  maxAgeMs?: number,
): CookieOptions {
  const isProduction = configService.get<string>('NODE_ENV') === 'production';
  const rawSameSite = (
    configService.get<string>('COOKIE_SAME_SITE') ?? 'lax'
  ).toLowerCase();

  const sameSite: 'lax' | 'strict' | 'none' =
    rawSameSite === 'none' || rawSameSite === 'strict' ? rawSameSite : 'lax';

  const secure = sameSite === 'none' ? true : isProduction;

  return {
    httpOnly: true,
    sameSite,
    secure,
    path: '/',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}
