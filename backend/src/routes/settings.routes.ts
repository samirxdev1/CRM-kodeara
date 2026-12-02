import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import { updateSettingsSchema, createApiKeySchema, objectIdSchema } from '../schemas';
import { z } from 'zod';
import * as settingsService from '../services/settingsService';

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get('/', requirePermission('settings', 'view'), async (_req, res) => {
  const settings = await settingsService.getSettings();
  res.json({ ok: true, data: settings });
});

settingsRouter.put(
  '/',
  requirePermission('settings', 'edit'),
  validate({ body: updateSettingsSchema }),
  async (req, res) => {
    const settings = await settingsService.updateSettings(req.body, req.user!);
    res.json({ ok: true, data: settings });
  },
);

settingsRouter.get('/api-keys', requirePermission('settings', 'view'), async (_req, res) => {
  const apiKeys = await settingsService.listApiKeys();
  res.json({ ok: true, data: apiKeys });
});

settingsRouter.post(
  '/api-keys',
  requirePermission('settings', 'edit'),
  validate({ body: createApiKeySchema }),
  async (req, res) => {
    const result = await settingsService.createApiKeyRecord(req.body.name, req.user!);
    res.status(201).json({ ok: true, data: result });
  },
);

settingsRouter.delete(
  '/api-keys/:id',
  requirePermission('settings', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await settingsService.deleteApiKeyRecord(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'API key deleted' } });
  },
);
