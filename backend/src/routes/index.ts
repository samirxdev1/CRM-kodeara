import { Router } from 'express';
import { authRouter } from './auth.routes';
import { usersRouter } from './users.routes';
import { settingsRouter } from './settings.routes';
import { clientsRouter } from './clients.routes';
import { leadsRouter } from './leads.routes';
import { publicLeadsRouter } from './publicLeads.routes';
import { quotationsRouter } from './quotations.routes';
import { quotationTemplatesRouter } from './quotationTemplates.routes';
import { projectsRouter } from './projects.routes';
import { invoicesRouter } from './invoices.routes';
import { paymentsRouter } from './payments.routes';
import { expensesRouter } from './expenses.routes';
import { renewalsRouter } from './renewals.routes';
import { tasksRouter } from './tasks.routes';
import { notificationsRouter } from './notifications.routes';
import { activityRouter } from './activity.routes';
import { searchRouter } from './search.routes';
import { backupRouter } from './backup.routes';
import { dashboardRouter } from './dashboard.routes';
import { reportsRouter } from './reports.routes';
import { generateOpenApiDocument } from '../utils/openapi';

export const apiRouter = Router();

// OpenAPI Spec endpoint
apiRouter.get('/openapi.json', (_req, res) => {
  const doc = generateOpenApiDocument();
  res.json(doc);
});

// Mount module routers
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', usersRouter);
apiRouter.use('/settings', settingsRouter);
apiRouter.use('/clients', clientsRouter);
apiRouter.use('/leads', leadsRouter);
apiRouter.use('/public', publicLeadsRouter);
apiRouter.use('/quotations', quotationsRouter);
apiRouter.use('/quotation-templates', quotationTemplatesRouter);
apiRouter.use('/projects', projectsRouter);
apiRouter.use('/invoices', invoicesRouter);
apiRouter.use('/payments', paymentsRouter);
apiRouter.use('/expenses', expensesRouter);
apiRouter.use('/renewals', renewalsRouter);
apiRouter.use('/tasks', tasksRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/activity', activityRouter);
apiRouter.use('/search', searchRouter);
apiRouter.use('/backup', backupRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/reports', reportsRouter);
