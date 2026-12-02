import { User } from '../models/User';
import { Client } from '../models/Client';
import { Lead } from '../models/Lead';
import { Quotation } from '../models/Quotation';
import { QuotationTemplate } from '../models/QuotationTemplate';
import { Project } from '../models/Project';
import { Invoice } from '../models/Invoice';
import { Payment } from '../models/Payment';
import { Expense } from '../models/Expense';
import { Renewal } from '../models/Renewal';
import { Task } from '../models/Task';
import { Setting } from '../models/Setting';
import { ActivityLog } from '../models/ActivityLog';

export async function createFullBackup(): Promise<Record<string, unknown>> {
  const [
    users,
    clients,
    leads,
    quotations,
    quotationTemplates,
    projects,
    invoices,
    payments,
    expenses,
    renewals,
    tasks,
    settings,
    activityLogs,
  ] = await Promise.all([
    User.find().lean(),
    Client.find().lean(),
    Lead.find().lean(),
    Quotation.find().lean(),
    QuotationTemplate.find().lean(),
    Project.find().lean(),
    Invoice.find().lean(),
    Payment.find().lean(),
    Expense.find().lean(),
    Renewal.find().lean(),
    Task.find().lean(),
    Setting.find().lean(),
    ActivityLog.find().sort({ createdAt: -1 }).limit(1000).lean(),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    version: '1.0',
    data: {
      users,
      clients,
      leads,
      quotations,
      quotationTemplates,
      projects,
      invoices,
      payments,
      expenses,
      renewals,
      tasks,
      settings,
      activityLogs,
    },
  };
}
