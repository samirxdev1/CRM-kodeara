import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import * as dashboardService from '../services/dashboardService';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get('/summary', async (_req, res) => {
  const summary = await dashboardService.getDashboardSummary();
  res.json({ ok: true, data: summary });
});
