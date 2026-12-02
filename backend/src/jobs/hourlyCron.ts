import cron from 'node-cron';
import { Invoice } from '../models/Invoice';
import { Quotation } from '../models/Quotation';
import { Renewal } from '../models/Renewal';
import { Task } from '../models/Task';
import { Notification } from '../models/Notification';
import { createNotification } from '../services/notificationService';
import { logger } from '../utils/logger';

export async function runHourlyJob(): Promise<void> {
  logger.info('Starting hourly background status maintenance job...');
  const now = new Date();

  try {
    // 1. Mark overdue invoices and notify
    const overdueInvoices = await Invoice.find({
      deletedAt: null,
      status: { $in: ['sent', 'partially_paid'] },
      dueDate: { $lt: now },
    });

    for (const inv of overdueInvoices) {
      inv.status = 'overdue';
      await inv.save();

      // Check if notification already exists to avoid duplicates
      const existingNotif = await Notification.findOne({
        type: 'invoice_overdue',
        entityId: inv.id,
      });

      if (!existingNotif) {
        await createNotification({
          title: 'Invoice Overdue',
          message: `Invoice ${inv.number} for ${inv.clientSnapshot?.name || 'Client'} is overdue by ₹${inv.balance / 100}`,
          type: 'invoice_overdue',
          entityType: 'invoice',
          entityId: inv.id,
        });
      }
    }

    // 2. Mark expired quotations
    const expiredQuotations = await Quotation.find({
      deletedAt: null,
      status: { $in: ['sent', 'viewed'] },
      validUntil: { $lt: now },
    });

    for (const q of expiredQuotations) {
      q.status = 'expired';
      await q.save();
    }

    // 3. Check upcoming renewals at 30, 15, and 7 days
    const daysIntervals = [30, 15, 7];
    for (const days of daysIntervals) {
      const targetStart = new Date(now.getTime() + (days - 1) * 24 * 60 * 60 * 1000);
      const targetEnd = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

      const dueRenewals = await Renewal.find({
        status: 'active',
        renewalDate: { $gte: targetStart, $lte: targetEnd },
      });

      for (const renewal of dueRenewals) {
        const notifTitle = `Renewal Due in ${days} Days`;
        const existingNotif = await Notification.findOne({
          type: 'renewal_due',
          entityId: renewal.id,
          title: notifTitle,
        });

        if (!existingNotif) {
          await createNotification({
            title: notifTitle,
            message: `Service '${renewal.title}' is up for renewal on ${renewal.renewalDate.toISOString().split('T')[0]}`,
            type: 'renewal_due',
            entityType: 'renewal',
            entityId: renewal.id,
          });
        }
      }
    }

    // 4. Check tasks due today
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const dueTasks = await Task.find({
      status: { $ne: 'done' },
      dueDate: { $gte: startOfToday, $lte: endOfToday },
    });

    for (const task of dueTasks) {
      const existingNotif = await Notification.findOne({
        type: 'task_due',
        entityId: task.id,
      });

      if (!existingNotif) {
        await createNotification({
          userId: task.assigneeId,
          title: 'Task Due Today',
          message: `Task '${task.title}' is due today`,
          type: 'task_due',
          entityType: 'task',
          entityId: task.id,
        });
      }
    }

    logger.info('Hourly background job completed successfully');
  } catch (err) {
    logger.error({ err }, 'Error occurred during hourly background job execution');
  }
}

export function startBackgroundJobs(): cron.ScheduledTask {
  // Run at minute 0 of every hour
  const scheduledJob = cron.schedule('0 * * * *', () => {
    runHourlyJob().catch((err) => logger.error({ err }, 'Unhandled cron error'));
  });

  return scheduledJob;
}
