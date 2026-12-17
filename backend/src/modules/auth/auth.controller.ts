import type { Request, Response } from 'express';
import * as authService from './auth.service';

export async function login(req: Request, res: Response) {
  const result = await authService.login(req.body);
  res.json(result);
}

export async function me(req: Request, res: Response) {
  // `authenticate` guarantees req.user is set before this runs.
  const user = await authService.getCurrentUser(req.user!.id);
  res.json({ user });
}
