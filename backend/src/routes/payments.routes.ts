import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import { paginationQuerySchema } from '../schemas';
import * as paymentService from '../services/paymentService';

export const paymentsRouter = Router();

paymentsRouter.use(requireAuth);

paymentsRouter.get(
  '/',
  requirePermission('payments', 'view'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const result = await paymentService.listPayments(req.query);
    res.json({ ok: true, data: result.payments, meta: result.meta });
  },
);
