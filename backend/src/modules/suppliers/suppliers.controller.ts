import type { Request, Response } from 'express';
import { parsePagination, paginated } from '../../lib/http';
import * as suppliersService from './suppliers.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { suppliers, total } = await suppliersService.listSuppliers({
    search: req.query.search as string | undefined,
    isActive: req.query.isActive as boolean | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(suppliers, total, pagination));
}

export async function get(req: Request, res: Response) {
  const supplier = await suppliersService.getSupplier(String(req.params.id));
  res.json({ supplier });
}

export async function create(req: Request, res: Response) {
  const supplier = await suppliersService.createSupplier(req.body);
  res.status(201).json({ supplier });
}

export async function update(req: Request, res: Response) {
  const supplier = await suppliersService.updateSupplier(String(req.params.id), req.body);
  res.json({ supplier });
}
