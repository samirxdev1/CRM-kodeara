import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createRenewalSchema,
  updateRenewalSchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as renewalService from '../services/renewalService';

export const renewalsRouter = Router();

renewalsRouter.use(requireAuth);

renewalsRouter.get(
  '/',
  requirePermission('renewals', 'view'),
  validate({
    query: paginationQuerySchema.extend({
      dueWithinDays: z.coerce.number().int().positive().optional(),
    }),
  }),
  async (req, res) => {
    const result = await renewalService.listRenewals(req.query);
    res.json({ ok: true, data: result.renewals, meta: result.meta });
  },
);

renewalsRouter.post(
  '/',
  requirePermission('renewals', 'create'),
  validate({ body: createRenewalSchema }),
  async (req, res) => {
    const renewal = await renewalService.createRenewal(req.body, req.user!);
    res.status(201).json({ ok: true, data: renewal });
  },
);

renewalsRouter.get(
  '/:id',
  requirePermission('renewals', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const renewal = await renewalService.getRenewalById(req.params.id);
    res.json({ ok: true, data: renewal });
  },
);

renewalsRouter.patch(
  '/:id',
  requirePermission('renewals', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateRenewalSchema,
  }),
  async (req, res) => {
    const renewal = await renewalService.updateRenewal(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: renewal });
  },
);

renewalsRouter.delete(
  '/:id',
  requirePermission('renewals', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await renewalService.deleteRenewal(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Renewal deleted successfully' } });
  },
);
