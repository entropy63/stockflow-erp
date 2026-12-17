import type { Request, Response } from 'express';
import * as reportingService from './reporting.service';

export async function lowStock(_req: Request, res: Response) {
  const items = await reportingService.getLowStock();
  res.json({ items });
}

export async function valuation(_req: Request, res: Response) {
  const result = await reportingService.getValuation();
  res.json(result);
}

export async function salesSummary(req: Request, res: Response) {
  const summary = await reportingService.getSalesSummary({
    from: req.query.from as unknown as Date | undefined,
    to: req.query.to as unknown as Date | undefined,
  });
  res.json(summary);
}

export async function dashboard(_req: Request, res: Response) {
  const result = await reportingService.getDashboard();
  res.json(result);
}
