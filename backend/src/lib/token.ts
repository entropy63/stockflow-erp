import jwt from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env } from '../env';

export interface TokenPayload {
  sub: string; // user id
  role: Role;
  email: string;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): TokenPayload {
  // Throws if invalid/expired; the auth middleware catches and maps to 401.
  const decoded = jwt.verify(token, env.JWT_SECRET);
  return decoded as TokenPayload;
}
