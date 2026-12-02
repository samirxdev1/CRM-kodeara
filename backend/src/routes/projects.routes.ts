import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createProjectSchema,
  updateProjectSchema,
  milestoneSchema,
  projectTaskItemSchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as projectService from '../services/projectService';

export const projectsRouter = Router();

projectsRouter.use(requireAuth);

projectsRouter.get(
  '/',
  requirePermission('projects', 'view'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const result = await projectService.listProjects(req.query);
    res.json({ ok: true, data: result.projects, meta: result.meta });
  },
);

projectsRouter.post(
  '/',
  requirePermission('projects', 'create'),
  validate({ body: createProjectSchema }),
  async (req, res) => {
    const project = await projectService.createProject(req.body, req.user!);
    res.status(201).json({ ok: true, data: project });
  },
);

projectsRouter.get(
  '/:id',
  requirePermission('projects', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const project = await projectService.getProjectById(req.params.id);
    res.json({ ok: true, data: project });
  },
);

projectsRouter.patch(
  '/:id',
  requirePermission('projects', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateProjectSchema,
  }),
  async (req, res) => {
    const project = await projectService.updateProject(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: project });
  },
);

projectsRouter.delete(
  '/:id',
  requirePermission('projects', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await projectService.deleteProject(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Project deleted successfully' } });
  },
);

// Milestone routes
projectsRouter.post(
  '/:id/milestones',
  requirePermission('projects', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: milestoneSchema,
  }),
  async (req, res) => {
    const project = await projectService.addProjectMilestone(req.params.id, req.body, req.user!);
    res.status(201).json({ ok: true, data: project });
  },
);

projectsRouter.patch(
  '/:id/milestones/:mid',
  requirePermission('projects', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema, mid: z.string().min(1) }),
    body: milestoneSchema.partial(),
  }),
  async (req, res) => {
    const project = await projectService.updateProjectMilestone(
      req.params.id,
      req.params.mid,
      req.body,
      req.user!,
    );
    res.json({ ok: true, data: project });
  },
);

projectsRouter.delete(
  '/:id/milestones/:mid',
  requirePermission('projects', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema, mid: z.string().min(1) }),
  }),
  async (req, res) => {
    const project = await projectService.deleteProjectMilestone(
      req.params.id,
      req.params.mid,
      req.user!,
    );
    res.json({ ok: true, data: project });
  },
);

// Project tasks subdocument routes
projectsRouter.post(
  '/:id/tasks',
  requirePermission('projects', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: projectTaskItemSchema,
  }),
  async (req, res) => {
    const project = await projectService.addProjectTask(req.params.id, req.body, req.user!);
    res.status(201).json({ ok: true, data: project });
  },
);

projectsRouter.patch(
  '/:id/tasks/:tid',
  requirePermission('projects', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema, tid: z.string().min(1) }),
    body: projectTaskItemSchema.partial(),
  }),
  async (req, res) => {
    const project = await projectService.updateProjectTask(
      req.params.id,
      req.params.tid,
      req.body,
      req.user!,
    );
    res.json({ ok: true, data: project });
  },
);

projectsRouter.delete(
  '/:id/tasks/:tid',
  requirePermission('projects', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema, tid: z.string().min(1) }),
  }),
  async (req, res) => {
    const project = await projectService.deleteProjectTask(
      req.params.id,
      req.params.tid,
      req.user!,
    );
    res.json({ ok: true, data: project });
  },
);
