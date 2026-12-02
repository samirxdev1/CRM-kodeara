import { Invoice } from '../models/Invoice';
import { Project } from '../models/Project';
import { Lead } from '../models/Lead';
import { Quotation } from '../models/Quotation';
import { Renewal } from '../models/Renewal';
import { Task } from '../models/Task';
import { ActivityLog } from '../models/ActivityLog';

export async function getDashboardSummary(): Promise<Record<string, unknown>> {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  // 12-month revenue series window
  const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

  const [
    monthInvoices,
    activeProjectsCount,
    newLeadsCount,
    allInvoices,
    overdueInvoices,
    expiringQuotations,
    upcomingRenewals,
    upcomingTasks,
    recentActivity,
    pipelineLeads,
  ] = await Promise.all([
    Invoice.find({
      deletedAt: null,
      issueDate: { $gte: startOfMonth, $lte: endOfMonth },
    }).lean(),

    Project.countDocuments({
      deletedAt: null,
      status: { $in: ['planning', 'design', 'development', 'review', 'live'] },
    }),

    Lead.countDocuments({
      createdAt: { $gte: startOfMonth },
    }),

    Invoice.find({
      deletedAt: null,
      issueDate: { $gte: twelveMonthsAgo },
    }).lean(),

    Invoice.find({
      deletedAt: null,
      status: { $in: ['sent', 'partially_paid', 'overdue'] },
      dueDate: { $lt: now },
    })
      .sort({ dueDate: 1 })
      .limit(5)
      .lean(),

    Quotation.find({
      deletedAt: null,
      status: { $in: ['sent', 'viewed'] },
      validUntil: { $gte: now, $lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) },
    })
      .sort({ validUntil: 1 })
      .limit(5)
      .lean(),

    Renewal.find({
      status: { $in: ['active', 'pending'] },
      renewalDate: { $gte: now, $lte: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) },
    })
      .populate('clientId', 'name')
      .sort({ renewalDate: 1 })
      .limit(5)
      .lean(),

    Task.find({
      status: { $ne: 'done' },
      dueDate: { $gte: now, $lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) },
    })
      .sort({ dueDate: 1 })
      .limit(5)
      .lean(),

    ActivityLog.find().sort({ createdAt: -1 }).limit(10).lean(),

    Lead.aggregate([
      { $group: { _id: '$stage', count: { $sum: 1 }, totalValue: { $sum: '$value' } } },
    ]),
  ]);

  // Monthly KPIs
  const currentMonthRevenue = monthInvoices.reduce((sum, inv) => sum + inv.paidAmount, 0);
  const currentMonthInvoiced = monthInvoices.reduce((sum, inv) => sum + inv.total, 0);

  // Group 12-month revenue
  const revenueSeriesMap: Record<string, { invoiced: number; collected: number }> = {};
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    revenueSeriesMap[key] = { invoiced: 0, collected: 0 };
  }

  for (const inv of allInvoices) {
    const d = new Date(inv.issueDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (revenueSeriesMap[key]) {
      revenueSeriesMap[key].invoiced += inv.total;
      revenueSeriesMap[key].collected += inv.paidAmount;
    }
  }

  const revenueSeries = Object.entries(revenueSeriesMap).map(([month, val]) => ({
    month,
    invoiced: val.invoiced,
    collected: val.collected,
  }));

  // Pipeline counts
  const pipelineCounts: Record<string, { count: number; totalValue: number }> = {
    new: { count: 0, totalValue: 0 },
    meeting: { count: 0, totalValue: 0 },
    quotation_sent: { count: 0, totalValue: 0 },
    negotiation: { count: 0, totalValue: 0 },
    won: { count: 0, totalValue: 0 },
    lost: { count: 0, totalValue: 0 },
  };

  for (const group of pipelineLeads) {
    if (pipelineCounts[group._id]) {
      pipelineCounts[group._id] = { count: group.count, totalValue: group.totalValue };
    }
  }

  return {
    kpis: {
      currentMonthRevenue,
      currentMonthInvoiced,
      activeProjectsCount,
      newLeadsCount,
    },
    revenueSeries,
    pipelineCounts,
    attentionLists: {
      overdueInvoices,
      expiringQuotations,
      upcomingRenewals,
      upcomingTasks,
    },
    recentActivity,
  };
}
