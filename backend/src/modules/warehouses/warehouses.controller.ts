import type { Request, Response } from 'express';
import { parsePagination, paginated } from '../../lib/http';
import * as warehousesService from './warehouses.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { warehouses, total } = await warehousesService.listWarehouses({
    search: req.query.search as string | undefined,
    isActive: req.query.isActive as boolean | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(warehouses, total, pagination));
}

export async function get(req: Request, res: Response) {
  const warehouse = await warehousesService.getWarehouse(String(req.params.id));
  res.json({ warehouse });
}

export async function create(req: Request, res: Response) {
  const warehouse = await warehousesService.createWarehouse(req.body);
  res.status(201).json({ warehouse });
}

export async function update(req: Request, res: Response) {
  const warehouse = await warehousesService.updateWarehouse(String(req.params.id), req.body);
  res.json({ warehouse });
}
