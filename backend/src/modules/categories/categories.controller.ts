import type { Request, Response } from 'express';
import { parsePagination, paginated } from '../../lib/http';
import * as categoriesService from './categories.service';

export async function list(req: Request, res: Response) {
  const pagination = parsePagination(req);
  const { categories, total } = await categoriesService.listCategories({
    search: req.query.search as string | undefined,
    skip: pagination.skip,
    take: pagination.take,
  });
  res.json(paginated(categories, total, pagination));
}

export async function get(req: Request, res: Response) {
  const category = await categoriesService.getCategory(String(req.params.id));
  res.json({ category });
}

export async function create(req: Request, res: Response) {
  const category = await categoriesService.createCategory(req.body);
  res.status(201).json({ category });
}

export async function update(req: Request, res: Response) {
  const category = await categoriesService.updateCategory(String(req.params.id), req.body);
  res.json({ category });
}

export async function remove(req: Request, res: Response) {
  await categoriesService.deleteCategory(String(req.params.id));
  res.status(204).send();
}
