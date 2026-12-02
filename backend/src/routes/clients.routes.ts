import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import { validate } from '../middleware/validate';
import {
  createClientSchema,
  updateClientSchema,
  importClientsSchema,
  paginationQuerySchema,
  objectIdSchema,
} from '../schemas';
import { z } from 'zod';
import * as clientService from '../services/clientService';

export const clientsRouter = Router();

clientsRouter.use(requireAuth);

clientsRouter.get(
  '/',
  requirePermission('clients', 'view'),
  validate({ query: paginationQuerySchema }),
  async (req, res) => {
    const result = await clientService.listClients(req.query);
    res.json({ ok: true, data: result.clients, meta: result.meta });
  },
);

clientsRouter.post(
  '/',
  requirePermission('clients', 'create'),
  validate({ body: createClientSchema }),
  async (req, res) => {
    const client = await clientService.createClient(req.body, req.user!);
    res.status(201).json({ ok: true, data: client });
  },
);

clientsRouter.post(
  '/import',
  requirePermission('clients', 'create'),
  validate({ body: importClientsSchema }),
  async (req, res) => {
    const result = await clientService.importClients(req.body.rows, req.user!);
    res.json({ ok: true, data: result });
  },
);

clientsRouter.get(
  '/:id',
  requirePermission('clients', 'view'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    const client = await clientService.getClientById(req.params.id);
    res.json({ ok: true, data: client });
  },
);

clientsRouter.patch(
  '/:id',
  requirePermission('clients', 'edit'),
  validate({
    params: z.object({ id: objectIdSchema }),
    body: updateClientSchema,
  }),
  async (req, res) => {
    const client = await clientService.updateClient(req.params.id, req.body, req.user!);
    res.json({ ok: true, data: client });
  },
);

clientsRouter.delete(
  '/:id',
  requirePermission('clients', 'delete'),
  validate({ params: z.object({ id: objectIdSchema }) }),
  async (req, res) => {
    await clientService.deleteClient(req.params.id, req.user!);
    res.json({ ok: true, data: { message: 'Client deleted successfully' } });
  },
);
