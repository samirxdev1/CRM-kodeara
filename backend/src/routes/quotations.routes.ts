import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createQuotationSchema,
  updateQuotationSchema,
  updateQuotationStatusSchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as quotationService from '../services/quotationService';

export const quotationsRouter = Router();

quotationsRouter.use(requireAuth);

quotationsRouter.get(
  '/',
  requirePermission('quotations', 'view'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const result = await quotationService.listQuotations(req.query);
    res.json({ ok: true, data: result.quotations, meta: result.meta });
  },
);

quotationsRouter.post(
  '/',
  requirePermission('quotations', 'create'),
  validate({ body: createQuotationSchema }),
  async (req, res) => {
    const quotation = await quotationService.createQuotation(req.body, req.user!);
    res.status(201).json({ ok: true, data: quotation });
  },
);

quotationsRouter.get(
  '/:id',
  requirePermission('quotations', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const quotation = await quotationService.getQuotationById(req.params.id);
    res.json({ ok: true, data: quotation });
  },
);

quotationsRouter.patch(
  '/:id',
  requirePermission('quotations', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateQuotationSchema,
  }),
  async (req, res) => {
    const quotation = await quotationService.updateQuotation(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: quotation });
  },
);

quotationsRouter.delete(
  '/:id',
  requirePermission('quotations', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await quotationService.deleteQuotation(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Quotation deleted successfully' } });
  },
);

quotationsRouter.post(
  '/:id/status',
  requirePermission('quotations', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateQuotationStatusSchema,
  }),
  async (req, res) => {
    const quotation = await quotationService.updateQuotationStatus(
      req.params.id,
      req.body.status,
      req.body.reason,
      req.user!,
    );
    res.json({ ok: true, data: quotation });
  },
);

quotationsRouter.post(
  '/:id/duplicate',
  requirePermission('quotations', 'create'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const copy = await quotationService.duplicateQuotation(req.params.id, req.user!);
    res.status(201).json({ ok: true, data: copy });
  },
);

quotationsRouter.post(
  '/:id/revision',
  requirePermission('quotations', 'create'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const revision = await quotationService.createQuotationRevision(req.params.id, req.user!);
    res.status(201).json({ ok: true, data: revision });
  },
);

quotationsRouter.post(
  '/:id/convert',
  requirePermission('quotations', 'create'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const result = await quotationService.convertQuotation(req.params.id, req.user!);
    res.status(201).json({ ok: true, data: result });
  },
);
