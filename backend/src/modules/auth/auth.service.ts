import type { User } from '@prisma/client';
import { prisma } from '../../db';
import { UnauthorizedError, NotFoundError } from '../../domain/errors';
import { verifyPassword } from '../../lib/password';
import { signToken } from '../../lib/token';
import type { LoginInput } from './auth.schema';
import { assertLoginAllowed, recordLoginFailure, recordLoginSuccess } from '../../lib/login-throttle';

// Shape returned to clients — never leak the password hash.
export function toPublicUser(user: User) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export async function login(input: LoginInput, ip: string) {
  assertLoginAllowed(input.email, ip);

  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Same error whether the email is unknown or the password is wrong, so the
  // endpoint can't be used to enumerate accounts.
  if (!user || !user.isActive) {
    recordLoginFailure(input.email, ip);
    throw new UnauthorizedError('Invalid email or password');
  }

  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    recordLoginFailure(input.email, ip);
    throw new UnauthorizedError('Invalid email or password');
  }

  recordLoginSuccess(input.email);
  const token = signToken({ sub: user.id, role: user.role, email: user.email });
  return { token, user: toPublicUser(user) };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new NotFoundError('User', userId);
  }
  return toPublicUser(user);
}
