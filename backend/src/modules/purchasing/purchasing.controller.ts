import type { Request, Response } from 'express';
import type { PurchaseOrderStatus } from '@prisma/client';
import { parsePagination, paginated, parseDate } from '../../lib/http';
import * as purchasingService from './purchasing.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { orders, total } = await purchasingService.listPurchaseOrders({
    status: req.query.status as PurchaseOrderStatus | undefined,
    supplierId: req.query.supplierId as string | undefined,
    search: (req.query.search as string | undefined)?.trim() || undefined,
    from: parseDate(req.query.from),
    to: parseDate(req.query.to, true),
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(orders, total, pagination));
}

export async function get(req: Request, res: Response) {
  const order = await purchasingService.getPurchaseOrder(String(req.params.id));
  res.json({ order });
}

export async function create(req: Request, res: Response) {
  const order = await purchasingService.createPurchaseOrder(req.body, req.user?.id);
  res.status(201).json({ order });
}

export async function update(req: Request, res: Response) {
  const order = await purchasingService.updatePurchaseOrder(String(req.params.id), req.body);
  res.json({ order });
}

export async function submit(req: Request, res: Response) {
  const order = await purchasingService.submitPurchaseOrder(String(req.params.id));
  res.json({ order });
}

export async function approve(req: Request, res: Response) {
  const order = await purchasingService.approvePurchaseOrder(String(req.params.id), req.user?.id);
  res.json({ order });
}

export async function cancel(req: Request, res: Response) {
  const order = await purchasingService.cancelPurchaseOrder(String(req.params.id));
  res.json({ order });
}

export async function receive(req: Request, res: Response) {
  const receipt = await purchasingService.receiveGoods(String(req.params.id), req.body, req.user?.id);
  res.status(201).json({ receipt });
}
