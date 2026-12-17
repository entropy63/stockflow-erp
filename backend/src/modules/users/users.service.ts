import { NotFoundError } from '../../domain/errors';
import { hashPassword } from '../../lib/password';
import { toPublicUser } from '../auth/auth.service';
import * as usersRepo from './users.repository';
import type { UserFilters } from './users.repository';
import type { CreateUserInput, UpdateUserInput } from './users.schema';

export async function listUsers(filters: UserFilters) {
  const [users, total] = await usersRepo.findMany(filters);
  return { users: users.map(toPublicUser), total };
}

export async function getUser(id: string) {
  const user = await usersRepo.findById(id);
  if (!user) {
    throw new NotFoundError('User', id);
  }
  return toPublicUser(user);
}

export async function createUser(input: CreateUserInput) {
  const passwordHash = await hashPassword(input.password);
  // Unique email is enforced by the DB; a duplicate surfaces as P2002 → 409.
  const user = await usersRepo.create({
    email: input.email,
    name: input.name,
    role: input.role,
    passwordHash,
  });
  return toPublicUser(user);
}

export async function updateUser(id: string, input: UpdateUserInput) {
  await getUser(id); // 404 if missing

  const data: Parameters<typeof usersRepo.update>[1] = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.role !== undefined) data.role = input.role;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  if (input.password !== undefined) data.passwordHash = await hashPassword(input.password);

  const user = await usersRepo.update(id, data);
  return toPublicUser(user);
}
