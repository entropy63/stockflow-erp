import type { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import * as authService from './auth.service';
import { AUTH_COOKIE, authCookieOptions } from '../../lib/cookies';

export async function login(req: Request, res: Response) {
  const { token, user } = await authService.login(req.body, req.ip ?? 'unknown');
  const exp = (jwt.decode(token) as { exp?: number } | null)?.exp;
  const maxAge = exp ? exp * 1000 - Date.now() : undefined;
  res.cookie(AUTH_COOKIE, token, authCookieOptions(maxAge));
  // The token stays in the httpOnly cookie; scripts only get the user.
  res.json({ user });
}

export async function logout(_req: Request, res: Response) {
  res.clearCookie(AUTH_COOKIE, authCookieOptions());
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  // `authenticate` guarantees req.user is set before this runs.
  const user = await authService.getCurrentUser(req.user!.id);
  res.json({ user });
}
