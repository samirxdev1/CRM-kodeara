import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { requirePermission } from '../middleware/permissions';
import * as reportService from '../services/reportService';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get('/revenue', requirePermission('reports', 'view'), async (req, res) => {
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;
  const report = await reportService.getRevenueReport(from, to);
  res.json({ ok: true, data: report });
});

reportsRouter.get('/receivables', requirePermission('reports', 'view'), async (_req, res) => {
  const report = await reportService.getReceivablesReport();
  res.json({ ok: true, data: report });
});

reportsRouter.get('/conversion', requirePermission('reports', 'view'), async (req, res) => {
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;
  const report = await reportService.getConversionReport(from, to);
  res.json({ ok: true, data: report });
});

reportsRouter.get('/lead-sources', requirePermission('reports', 'view'), async (req, res) => {
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;
  const report = await reportService.getLeadSourcesReport(from, to);
  res.json({ ok: true, data: report });
});

reportsRouter.get('/project-profit', requirePermission('reports', 'view'), async (req, res) => {
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;
  const report = await reportService.getProjectProfitReport(from, to);
  res.json({ ok: true, data: report });
});

reportsRouter.get('/expenses', requirePermission('reports', 'view'), async (req, res) => {
  const from = req.query.from as string | undefined;
  const to = req.query.to as string | undefined;
  const report = await reportService.getExpensesReport(from, to);
  res.json({ ok: true, data: report });
});

reportsRouter.get(
  '/client-statement/:clientId',
  requirePermission('reports', 'view'),
  async (req, res) => {
    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;
    const report = await reportService.getClientStatementReport(req.params.clientId, from, to);
    res.json({ ok: true, data: report });
  },
);
