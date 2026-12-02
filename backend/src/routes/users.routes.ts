import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createUserSchema,
  updateUserSchema,
  resetPasswordSchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as userService from '../services/userService';

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/', requirePermission('users', 'view'), async (_req, res) => {
  const users = await userService.listUsers();
  res.json({ ok: true, data: users });
});

usersRouter.post(
  '/',
  requirePermission('users', 'create'),
  validate({ body: createUserSchema }),
  async (req, res) => {
    const result = await userService.createUser(req.body, req.user!);
    res.status(201).json({ ok: true, data: result });
  },
);

usersRouter.patch(
  '/:id',
  requirePermission('users', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateUserSchema,
  }),
  async (req, res) => {
    const updated = await userService.updateUser(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: updated });
  },
);

usersRouter.post(
  '/:id/reset-password',
  requirePermission('users', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: resetPasswordSchema,
  }),
  async (req, res) => {
    const result = await userService.resetUserPassword(
      req.params.id,
      req.user!,
      req.body.newPassword,
    );
    res.json({ ok: true, data: result });
  },
);
