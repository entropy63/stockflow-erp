import type { Request, Response } from 'express';
import { parsePagination, paginated } from '../../lib/http';
import type { Role } from '@prisma/client';
import * as usersService from './users.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { users, total } = await usersService.listUsers({
    search: req.query.search as string | undefined,
    role: req.query.role as Role | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(users, total, pagination));
}

export async function get(req: Request, res: Response) {
  const user = await usersService.getUser(String(req.params.id));
  res.json({ user });
}

export async function create(req: Request, res: Response) {
  const user = await usersService.createUser(req.body);
  res.status(201).json({ user });
}

export async function update(req: Request, res: Response) {
  const user = await usersService.updateUser(String(req.params.id), req.body);
  res.json({ user });
}
