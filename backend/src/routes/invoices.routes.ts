import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createInvoiceSchema,
  updateInvoiceSchema,
  updateInvoiceStatusSchema,
  addPaymentSchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as invoiceService from '../services/invoiceService';

export const invoicesRouter = Router();

invoicesRouter.use(requireAuth);

invoicesRouter.get(
  '/',
  requirePermission('invoices', 'view'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const result = await invoiceService.listInvoices(req.query);
    res.json({ ok: true, data: result.invoices, meta: result.meta });
  },
);

invoicesRouter.post(
  '/',
  requirePermission('invoices', 'create'),
  validate({ body: createInvoiceSchema }),
  async (req, res) => {
    const invoice = await invoiceService.createInvoice(req.body, req.user!);
    res.status(201).json({ ok: true, data: invoice });
  },
);

invoicesRouter.get(
  '/:id',
  requirePermission('invoices', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const invoice = await invoiceService.getInvoiceById(req.params.id);
    res.json({ ok: true, data: invoice });
  },
);

invoicesRouter.patch(
  '/:id',
  requirePermission('invoices', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateInvoiceSchema,
  }),
  async (req, res) => {
    const invoice = await invoiceService.updateInvoice(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: invoice });
  },
);

invoicesRouter.delete(
  '/:id',
  requirePermission('invoices', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await invoiceService.deleteInvoice(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Invoice deleted successfully' } });
  },
);

invoicesRouter.post(
  '/:id/status',
  requirePermission('invoices', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateInvoiceStatusSchema,
  }),
  async (req, res) => {
    const invoice = await invoiceService.updateInvoiceStatus(
      req.params.id,
      req.body.status,
      req.user!,
    );
    res.json({ ok: true, data: invoice });
  },
);

invoicesRouter.post(
  '/:id/payments',
  requirePermission('payments', 'create'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: addPaymentSchema,
  }),
  async (req, res) => {
    const result = await invoiceService.addPaymentToInvoice(req.params.id, req.body, req.user!);
    res.status(201).json({ ok: true, data: result });
  },
);
