import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import * as notificationService from '../services/notificationService';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get('/', async (req, res) => {
  const notifications = await notificationService.listNotifications(req.user?.id);
  res.json({ ok: true, data: notifications });
});

notificationsRouter.post('/read-all', async (req, res) => {
  await notificationService.markAllNotificationsRead(req.user?.id);
  res.json({ ok: true, data: { message: 'All notifications marked as read' } });
});
