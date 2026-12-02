import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createTaskSchema,
  updateTaskSchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as taskService from '../services/taskService';

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

tasksRouter.get(
  '/',
  requirePermission('tasks', 'view'),
  validate({
    query: paginationQuerySchema.extend({
      view: z.enum(['today', 'upcoming', 'overdue']).optional(),
      assigneeId: objectIdSchema.optional(),
      projectId: objectIdSchema.optional(),
    }),
  }),
  async (req, res) => {
    const result = await taskService.listTasks(req.query as taskService.ListTasksQuery);
    res.json({ ok: true, data: result.tasks, meta: result.meta });
  },
);

tasksRouter.post(
  '/',
  requirePermission('tasks', 'create'),
  validate({ body: createTaskSchema }),
  async (req, res) => {
    const task = await taskService.createTask(req.body, req.user!);
    res.status(201).json({ ok: true, data: task });
  },
);

tasksRouter.get(
  '/:id',
  requirePermission('tasks', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const task = await taskService.getTaskById(req.params.id);
    res.json({ ok: true, data: task });
  },
);

tasksRouter.patch(
  '/:id',
  requirePermission('tasks', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateTaskSchema,
  }),
  async (req, res) => {
    const task = await taskService.updateTask(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: task });
  },
);

tasksRouter.delete(
  '/:id',
  requirePermission('tasks', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await taskService.deleteTask(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Task deleted successfully' } });
  },
);
