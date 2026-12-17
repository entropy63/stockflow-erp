import type { Request, Response } from 'express';
import type { SalesOrderStatus } from '@prisma/client';
import { parsePagination, paginated, parseDate } from '../../lib/http';
import * as salesService from './sales.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { orders, total } = await salesService.listSalesOrders({
    status: req.query.status as SalesOrderStatus | undefined,
    customerId: req.query.customerId as string | undefined,
    search: (req.query.search as string | undefined)?.trim() || undefined,
    from: parseDate(req.query.from),
    to: parseDate(req.query.to, true),
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(orders, total, pagination));
}

export async function get(req: Request, res: Response) {
  const order = await salesService.getSalesOrder(String(req.params.id));
  res.json({ order });
}

export async function create(req: Request, res: Response) {
  const order = await salesService.createSalesOrder(req.body, req.user?.id);
  res.status(201).json({ order });
}

export async function update(req: Request, res: Response) {
  const order = await salesService.updateSalesOrder(String(req.params.id), req.body);
  res.json({ order });
}

export async function confirm(req: Request, res: Response) {
  const order = await salesService.confirmSalesOrder(String(req.params.id));
  res.json({ order });
}

export async function cancel(req: Request, res: Response) {
  const order = await salesService.cancelSalesOrder(String(req.params.id));
  res.json({ order });
}

export async function ship(req: Request, res: Response) {
  const shipment = await salesService.shipGoods(String(req.params.id), req.body, req.user?.id);
  res.status(201).json({ shipment });
}

export async function invoice(req: Request, res: Response) {
  const invoice = await salesService.createInvoice(String(req.params.id), req.body, req.user?.id);
  res.status(201).json({ invoice });
}
