import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import * as searchService from '../services/searchService';

export const searchRouter = Router();

searchRouter.use(requireAuth);

searchRouter.get('/', async (req, res) => {
  const q = (req.query.q as string) || '';
  const results = await searchService.searchAll(q);
  res.json({ ok: true, data: results });
});
