import type { Request, Response } from 'express';
import { parsePagination, paginated } from '../../lib/http';
import * as customersService from './customers.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { customers, total } = await customersService.listCustomers({
    search: req.query.search as string | undefined,
    isActive: req.query.isActive as boolean | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(customers, total, pagination));
}

export async function get(req: Request, res: Response) {
  const customer = await customersService.getCustomer(String(req.params.id));
  res.json({ customer });
}

export async function create(req: Request, res: Response) {
  const customer = await customersService.createCustomer(req.body);
  res.status(201).json({ customer });
}

export async function update(req: Request, res: Response) {
  const customer = await customersService.updateCustomer(String(req.params.id), req.body);
  res.json({ customer });
}
