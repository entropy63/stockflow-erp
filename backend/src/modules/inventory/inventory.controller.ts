import type { Request, Response } from 'express';
import { parsePagination, paginated } from '../../lib/http';
import * as inventoryService from './inventory.service';

export async function listBalances(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { balances, total } = await inventoryService.listBalances({
    warehouseId: req.query.warehouseId as string | undefined,
    productId: req.query.productId as string | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(balances, total, pagination));
}

export async function listMovements(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { movements, total } = await inventoryService.listMovements({
    warehouseId: req.query.warehouseId as string | undefined,
    productId: req.query.productId as string | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(movements, total, pagination));
}

export async function createAdjustment(req: Request, res: Response) {
  const adjustment = await inventoryService.createAdjustment(req.body, req.user?.id);
  res.status(201).json({ adjustment });
}

export async function createTransfer(req: Request, res: Response) {
  const transfer = await inventoryService.createTransfer(req.body, req.user?.id);
  res.status(201).json({ transfer });
}
