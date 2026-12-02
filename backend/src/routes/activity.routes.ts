import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import * as activityService from '../services/activityService';

export const activityRouter = Router();

activityRouter.use(requireAuth);

activityRouter.get('/', requirePermission('activity', 'view'), async (req, res) => {
  const page = parseInt(req.query.page as string, 10) || 1;
  const limit = parseInt(req.query.limit as string, 10) || 50;
  const result = await activityService.listActivities(page, limit);
  res.json({ ok: true, data: result.activities, meta: result.meta });
});
