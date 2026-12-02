import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createExpenseSchema,
  updateExpenseSchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as expenseService from '../services/expenseService';

export const expensesRouter = Router();

expensesRouter.use(requireAuth);

expensesRouter.get(
  '/',
  requirePermission('expenses', 'view'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const result = await expenseService.listExpenses(req.query);
    res.json({ ok: true, data: result.expenses, meta: result.meta });
  },
);

expensesRouter.post(
  '/',
  requirePermission('expenses', 'create'),
  validate({ body: createExpenseSchema }),
  async (req, res) => {
    const expense = await expenseService.createExpense(req.body, req.user!);
    res.status(201).json({ ok: true, data: expense });
  },
);

expensesRouter.get(
  '/:id',
  requirePermission('expenses', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const expense = await expenseService.getExpenseById(req.params.id);
    res.json({ ok: true, data: expense });
  },
);

expensesRouter.patch(
  '/:id',
  requirePermission('expenses', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateExpenseSchema,
  }),
  async (req, res) => {
    const expense = await expenseService.updateExpense(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: expense });
  },
);

expensesRouter.delete(
  '/:id',
  requirePermission('expenses', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await expenseService.deleteExpense(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Expense deleted successfully' } });
  },
);
