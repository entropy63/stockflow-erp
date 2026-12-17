import type { Request, Response } from 'express';
import type { InvoiceStatus } from '@prisma/client';
import { parsePagination, paginated, parseDate } from '../../lib/http';
import * as invoicesService from './invoices.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { invoices, total } = await invoicesService.listInvoices({
    status: req.query.status as InvoiceStatus | undefined,
    salesOrderId: req.query.salesOrderId as string | undefined,
    search: (req.query.search as string | undefined)?.trim() || undefined,
    from: parseDate(req.query.from),
    to: parseDate(req.query.to, true),
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(invoices, total, pagination));
}

export async function get(req: Request, res: Response) {
  const invoice = await invoicesService.getInvoice(String(req.params.id));
  res.json({ invoice });
}

export async function pay(req: Request, res: Response) {
  const invoice = await invoicesService.payInvoice(String(req.params.id));
  res.json({ invoice });
}

export async function voidInvoice(req: Request, res: Response) {
  const invoice = await invoicesService.voidInvoice(String(req.params.id));
  res.json({ invoice });
}
