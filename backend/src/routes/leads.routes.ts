import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createLeadSchema,
  updateLeadSchema,
  updateLeadStageSchema,
  addLeadActivitySchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as leadService from '../services/leadService';

export const leadsRouter = Router();

leadsRouter.use(requireAuth);

leadsRouter.get(
  '/',
  requirePermission('leads', 'view'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const result = await leadService.listLeads(req.query);
    res.json({ ok: true, data: result.leads, meta: result.meta });
  },
);

leadsRouter.post(
  '/',
  requirePermission('leads', 'create'),
  validate({ body: createLeadSchema }),
  async (req, res) => {
    const lead = await leadService.createLead(req.body, req.user);
    res.status(201).json({ ok: true, data: lead });
  },
);

leadsRouter.get(
  '/:id',
  requirePermission('leads', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const lead = await leadService.getLeadById(req.params.id);
    res.json({ ok: true, data: lead });
  },
);

leadsRouter.patch(
  '/:id',
  requirePermission('leads', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateLeadSchema,
  }),
  async (req, res) => {
    const lead = await leadService.updateLead(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: lead });
  },
);

leadsRouter.delete(
  '/:id',
  requirePermission('leads', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await leadService.deleteLead(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Lead deleted successfully' } });
  },
);

leadsRouter.patch(
  '/:id/stage',
  requirePermission('leads', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateLeadStageSchema,
  }),
  async (req, res) => {
    const lead = await leadService.updateLeadStage(
      req.params.id,
      req.body.stage,
      req.body.lostReason,
      req.user!,
    );
    res.json({ ok: true, data: lead });
  },
);

leadsRouter.post(
  '/:id/activities',
  requirePermission('leads', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: addLeadActivitySchema,
  }),
  async (req, res) => {
    const lead = await leadService.addLeadActivity(req.params.id, req.body, req.user!);
    res.status(201).json({ ok: true, data: lead });
  },
);
