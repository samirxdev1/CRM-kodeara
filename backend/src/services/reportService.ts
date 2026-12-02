import { Types } from 'mongoose';
import { Invoice } from '../models/Invoice';
import { Payment } from '../models/Payment';
import { Expense } from '../models/Expense';
import { Lead } from '../models/Lead';
import { Quotation } from '../models/Quotation';
import { Project } from '../models/Project';
import { Client } from '../models/Client';
import { AppError } from '../errors';

function buildDateFilter(from?: string, to?: string, dateField = 'createdAt') {
  const filter: Record<string, unknown> = {};
  if (from || to) {
    filter[dateField] = {};
    if (from) {
      (filter[dateField] as Record<string, unknown>).$gte = new Date(from);
    }
    if (to) {
      (filter[dateField] as Record<string, unknown>).$lte = new Date(to);
    }
  }
  return filter;
}

export async function getRevenueReport(from?: string, to?: string) {
  const filter = { deletedAt: null, ...buildDateFilter(from, to, 'issueDate') };
  const invoices = await Invoice.find(filter).lean();

  let totalInvoiced = 0;
  let totalCollected = 0;
  let totalReceivable = 0;

  for (const inv of invoices) {
    totalInvoiced += inv.total;
    totalCollected += inv.paidAmount;
    totalReceivable += inv.balance;
  }

  return {
    totalInvoiced,
    totalCollected,
    totalReceivable,
    invoiceCount: invoices.length,
  };
}

export async function getReceivablesReport() {
  const now = new Date();
  const invoices = await Invoice.find({
    deletedAt: null,
    balance: { $gt: 0 },
    status: { $ne: 'cancelled' },
  }).lean();

  const buckets = {
    current: { label: '0-30 Days', amount: 0, count: 0 },
    thirtyToSixty: { label: '31-60 Days', amount: 0, count: 0 },
    sixtyToNinety: { label: '61-90 Days', amount: 0, count: 0 },
    ninetyPlus: { label: '90+ Days', amount: 0, count: 0 },
  };

  for (const inv of invoices) {
    const diffDays = Math.floor(
      (now.getTime() - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays <= 30) {
      buckets.current.amount += inv.balance;
      buckets.current.count += 1;
    } else if (diffDays <= 60) {
      buckets.thirtyToSixty.amount += inv.balance;
      buckets.thirtyToSixty.count += 1;
    } else if (diffDays <= 90) {
      buckets.sixtyToNinety.amount += inv.balance;
      buckets.sixtyToNinety.count += 1;
    } else {
      buckets.ninetyPlus.amount += inv.balance;
      buckets.ninetyPlus.count += 1;
    }
  }

  return buckets;
}

export async function getConversionReport(from?: string, to?: string) {
  const quotationFilter = { deletedAt: null, ...buildDateFilter(from, to, 'issueDate') };
  const leadFilter = buildDateFilter(from, to, 'createdAt');

  const [quotations, leads] = await Promise.all([
    Quotation.find(quotationFilter).lean(),
    Lead.find(leadFilter).lean(),
  ]);

  const totalQuotations = quotations.length;
  const acceptedQuotations = quotations.filter((q) => q.status === 'accepted').length;
  const rejectedQuotations = quotations.filter((q) => q.status === 'rejected').length;

  const totalLeads = leads.length;
  const wonLeads = leads.filter((l) => l.stage === 'won').length;
  const lostLeads = leads.filter((l) => l.stage === 'lost').length;

  return {
    quotations: {
      total: totalQuotations,
      accepted: acceptedQuotations,
      rejected: rejectedQuotations,
      conversionRate: totalQuotations > 0 ? (acceptedQuotations / totalQuotations) * 100 : 0,
    },
    leads: {
      total: totalLeads,
      won: wonLeads,
      lost: lostLeads,
      winRate: totalLeads > 0 ? (wonLeads / totalLeads) * 100 : 0,
    },
  };
}

export async function getLeadSourcesReport(from?: string, to?: string) {
  const filter = buildDateFilter(from, to, 'createdAt');
  const leads = await Lead.find(filter).lean();

  const sources: Record<string, { count: number; wonCount: number; wonValue: number }> = {};

  for (const lead of leads) {
    const src = lead.source || 'other';
    if (!sources[src]) {
      sources[src] = { count: 0, wonCount: 0, wonValue: 0 };
    }
    sources[src].count++;
    if (lead.stage === 'won') {
      sources[src].wonCount++;
      sources[src].wonValue += lead.value || 0;
    }
  }

  return Object.entries(sources).map(([source, data]) => ({
    source,
    ...data,
  }));
}

export async function getProjectProfitReport(from?: string, to?: string) {
  const filter = { deletedAt: null, ...buildDateFilter(from, to, 'createdAt') };
  const projects = await Project.find(filter).lean();

  const result = await Promise.all(
    projects.map(async (project) => {
      const [invoices, expenses] = await Promise.all([
        Invoice.find({ projectId: project._id, deletedAt: null }).lean(),
        Expense.find({ projectId: project._id }).lean(),
      ]);

      const totalRevenue = invoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
      const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
      const profit = totalRevenue - totalExpenses;
      const margin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

      return {
        projectId: project._id.toString(),
        name: project.name,
        budget: project.budget,
        revenue: totalRevenue,
        expenses: totalExpenses,
        profit,
        margin: Math.round(margin * 10) / 10,
      };
    }),
  );

  return result;
}

export async function getExpensesReport(from?: string, to?: string) {
  const filter = buildDateFilter(from, to, 'date');
  const expenses = await Expense.find(filter).lean();

  const byCategory: Record<string, number> = {};
  let total = 0;

  for (const exp of expenses) {
    byCategory[exp.category] = (byCategory[exp.category] || 0) + exp.amount;
    total += exp.amount;
  }

  return {
    total,
    byCategory: Object.entries(byCategory).map(([category, amount]) => ({
      category,
      amount,
      percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
    })),
  };
}

export async function getClientStatementReport(clientId: string, from?: string, to?: string) {
  if (!Types.ObjectId.isValid(clientId)) {
    throw AppError.badRequest('Invalid clientId');
  }

  const client = await Client.findOne({ _id: clientId, deletedAt: null }).lean();
  if (!client) {
    throw AppError.notFound('Client not found');
  }

  const dateFilter = buildDateFilter(from, to, 'issueDate');
  const paymentDateFilter = buildDateFilter(from, to, 'date');

  const [quotations, invoices, payments] = await Promise.all([
    Quotation.find({ clientId, deletedAt: null, ...dateFilter })
      .sort({ issueDate: 1 })
      .lean(),
    Invoice.find({ clientId, deletedAt: null, ...dateFilter })
      .sort({ issueDate: 1 })
      .lean(),
    Payment.find({ clientId, ...paymentDateFilter })
      .sort({ date: 1 })
      .lean(),
  ]);

  const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total, 0);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  const outstandingBalance = totalInvoiced - totalPaid;

  return {
    client: {
      id: client._id.toString(),
      name: client.name,
      contactPerson: client.contactPerson,
      email: client.email,
      phone: client.phone,
    },
    summary: {
      totalInvoiced,
      totalPaid,
      outstandingBalance,
    },
    quotations,
    invoices,
    payments,
  };
}
