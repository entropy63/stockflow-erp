import type { Request, Response } from 'express';
import { parsePagination, paginated } from '../../lib/http';
import * as productsService from './products.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { products, total } = await productsService.listProducts({
    search: req.query.search as string | undefined,
    categoryId: req.query.categoryId as string | undefined,
    isActive: req.query.isActive as boolean | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(products, total, pagination));
}

export async function get(req: Request, res: Response) {
  const product = await productsService.getProduct(String(req.params.id));
  res.json({ product });
}

export async function create(req: Request, res: Response) {
  const product = await productsService.createProduct(req.body);
  res.status(201).json({ product });
}

export async function update(req: Request, res: Response) {
  const product = await productsService.updateProduct(String(req.params.id), req.body);
  res.json({ product });
}
