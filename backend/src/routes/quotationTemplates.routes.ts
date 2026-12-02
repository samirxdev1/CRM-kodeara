import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createQuotationTemplateSchema,
  updateQuotationTemplateSchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as templateService from '../services/quotationTemplateService';

export const quotationTemplatesRouter = Router();

quotationTemplatesRouter.use(requireAuth);

quotationTemplatesRouter.get(
  '/',
  requirePermission('quotationTemplates', 'view'),
  async (_req, res) => {
    const templates = await templateService.listQuotationTemplates();
    res.json({ ok: true, data: templates });
  },
);

quotationTemplatesRouter.post(
  '/',
  requirePermission('quotationTemplates', 'create'),
  validate({ body: createQuotationTemplateSchema }),
  async (req, res) => {
    const template = await templateService.createQuotationTemplate(req.body, req.user!);
    res.status(201).json({ ok: true, data: template });
  },
);

quotationTemplatesRouter.get(
  '/:id',
  requirePermission('quotationTemplates', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const template = await templateService.getQuotationTemplateById(req.params.id);
    res.json({ ok: true, data: template });
  },
);

quotationTemplatesRouter.patch(
  '/:id',
  requirePermission('quotationTemplates', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateQuotationTemplateSchema,
  }),
  async (req, res) => {
    const template = await templateService.updateQuotationTemplate(
      req.params.id,
      req.body,
      req.user!,
    );
    res.json({ ok: true, data: template });
  },
);

quotationTemplatesRouter.delete(
  '/:id',
  requirePermission('quotationTemplates', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await templateService.deleteQuotationTemplate(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Quotation template deleted' } });
  },
);
