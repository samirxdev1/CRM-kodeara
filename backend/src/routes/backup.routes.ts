import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../errors';
import * as backupService from '../services/backupService';

export const backupRouter = Router();

backupRouter.use(requireAuth);

backupRouter.get('/', async (req, res) => {
  if (req.user?.role !== 'founder') {
    throw AppError.forbidden('Only the Founder can download a full database backup');
  }

  const backupData = await backupService.createFullBackup();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="kodeara-crm-backup-${new Date().toISOString().split('T')[0]}.json"`,
  );
  res.json({ ok: true, data: backupData });
});
