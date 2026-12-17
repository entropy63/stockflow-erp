import { NotFoundError } from '../../domain/errors';
import * as customersRepo from './customers.repository';
import type { CustomerFilters } from './customers.repository';
import type { CreateCustomerInput, UpdateCustomerInput } from './customers.schema';

export async function listCustomers(filters: CustomerFilters) {
  const [customers, total] = await customersRepo.findMany(filters);
  return { customers, total };
}

export async function getCustomer(id: string) {
  const customer = await customersRepo.findById(id);
  if (!customer) {
    throw new NotFoundError('Customer', id);
  }
  return customer;
}

export function createCustomer(input: CreateCustomerInput) {
  return customersRepo.create(input);
}

export async function updateCustomer(id: string, input: UpdateCustomerInput) {
  await getCustomer(id);
  return customersRepo.update(id, input);
}
