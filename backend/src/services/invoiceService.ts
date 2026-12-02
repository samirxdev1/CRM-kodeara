import { Types } from 'mongoose';
import { Invoice, IInvoice, InvoiceStatus } from '../models/Invoice';
import { Payment, IPayment, PaymentMode } from '../models/Payment';
import { Client } from '../models/Client';
import { IUser } from '../models/User';
import { Setting } from '../models/Setting';
import { AppError } from '../errors';
import { withTransaction } from '../db';
import { getNextDocumentNumber } from '../utils/numbering';
import { calculateInvoiceTotals, calculatePaymentBalance } from '../utils/money';
import { logActivity } from './activityService';
import { createNotification } from './notificationService';

export interface ListInvoicesQuery {
  page?: number;
  limit?: number;
  status?: string;
  clientId?: string;
  projectId?: string;
  from?: string;
  to?: string;
  sort?: string;
  q?: string;
}

export async function listInvoices(query: ListInvoicesQuery): Promise<{
  invoices: IInvoice[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { deletedAt: null };

  if (query.status) {
    filter.status = query.status;
  }
  if (query.clientId && Types.ObjectId.isValid(query.clientId)) {
    filter.clientId = new Types.ObjectId(query.clientId);
  }
  if (query.projectId && Types.ObjectId.isValid(query.projectId)) {
    filter.projectId = new Types.ObjectId(query.projectId);
  }
  if (query.from || query.to) {
    filter.issueDate = {};
    if (query.from) {
      (filter.issueDate as Record<string, unknown>).$gte = new Date(query.from);
    }
    if (query.to) {
      (filter.issueDate as Record<string, unknown>).$lte = new Date(query.to);
    }
  }

  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { number: { $regex: escaped, $options: 'i' } },
      { 'clientSnapshot.name': { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { createdAt: -1 };

  const [invoices, total] = await Promise.all([
    Invoice.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Invoice.countDocuments(filter),
  ]);

  return {
    invoices: invoices as unknown as IInvoice[],
    meta: { page, limit, total },
  };
}

export async function getInvoiceById(id: string): Promise<IInvoice> {
  const invoice = await Invoice.findOne({ _id: id, deletedAt: null });
  if (!invoice) {
    throw AppError.notFound('Invoice not found');
  }

  // Compute overdue dynamically
  if (
    invoice.status !== 'paid' &&
    invoice.status !== 'cancelled' &&
    invoice.dueDate < new Date() &&
    invoice.status !== 'overdue'
  ) {
    invoice.status = 'overdue';
    await invoice.save();
  }

  return invoice;
}

export async function createInvoice(
  data: Partial<IInvoice> & { clientId: string },
  currentUser: IUser,
): Promise<IInvoice> {
  const client = await Client.findOne({ _id: data.clientId, deletedAt: null });
  if (!client) {
    throw AppError.notFound('Client not found');
  }

  if (!data.items || data.items.length === 0) {
    throw AppError.badRequest('Invoice must contain at least one line item');
  }

  // Calculate totals strictly on the server
  const totals = calculateInvoiceTotals({
    items: data.items,
    discount: data.discount,
    gstEnabled: data.gstEnabled,
    gstRate: data.gstRate,
  });

  const issueDate = data.issueDate ? new Date(data.issueDate) : new Date();
  const dueDate = data.dueDate
    ? new Date(data.dueDate)
    : new Date(issueDate.getTime() + 14 * 24 * 60 * 60 * 1000);

  const number = await getNextDocumentNumber('invoice', issueDate.getFullYear());
  const settings = await Setting.findOne().lean();

  const invoice = await Invoice.create({
    ...data,
    number,
    status: 'draft',
    clientId: client._id,
    clientSnapshot: {
      name: client.name,
      contactPerson: client.contactPerson,
      phone: client.phone,
      email: client.email,
      city: client.city,
      address: client.address,
      gstin: client.gstin,
    },
    issueDate,
    dueDate,
    items: data.items.map((item) => ({
      ...item,
      amount: item.qty * item.rate,
    })),
    discount: totals.discount,
    gstEnabled: Boolean(data.gstEnabled),
    gstRate: data.gstRate ?? 18,
    gstAmount: totals.gstAmount,
    total: totals.total,
    paidAmount: 0,
    balance: totals.total,
    paymentDetailsSnapshot: settings?.paymentDetails,
    deletedAt: null,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'invoice',
    entityId: invoice.id,
    summary: `Created invoice ${invoice.number} for ${client.name}`,
  });

  return invoice;
}

export async function updateInvoice(
  id: string,
  data: Partial<IInvoice>,
  currentUser: IUser,
): Promise<IInvoice> {
  const invoice = await Invoice.findOne({ _id: id, deletedAt: null });
  if (!invoice) {
    throw AppError.notFound('Invoice not found');
  }

  if (invoice.status === 'paid') {
    throw AppError.badRequest('Paid invoice cannot be modified');
  }

  if (
    data.items ||
    data.discount !== undefined ||
    data.gstEnabled !== undefined ||
    data.gstRate !== undefined
  ) {
    const items = data.items || invoice.items;
    const totals = calculateInvoiceTotals({
      items,
      discount: data.discount !== undefined ? data.discount : invoice.discount,
      gstEnabled: data.gstEnabled !== undefined ? data.gstEnabled : invoice.gstEnabled,
      gstRate: data.gstRate !== undefined ? data.gstRate : invoice.gstRate,
    });

    invoice.items = items.map((item) => ({
      ...item,
      amount: item.qty * item.rate,
    }));
    invoice.discount = totals.discount;
    invoice.gstAmount = totals.gstAmount;
    invoice.total = totals.total;
    invoice.balance = totals.total - invoice.paidAmount;

    if (invoice.balance < 0) {
      throw AppError.badRequest('New total is less than already paid amount');
    }
  }

  Object.assign(invoice, data);
  invoice.updatedBy = currentUser._id;
  await invoice.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'invoice',
    entityId: invoice.id,
    summary: `Updated invoice ${invoice.number}`,
  });

  return invoice;
}

export async function deleteInvoice(id: string, currentUser: IUser): Promise<void> {
  const invoice = await Invoice.findOne({ _id: id, deletedAt: null });
  if (!invoice) {
    throw AppError.notFound('Invoice not found');
  }

  if (invoice.paidAmount > 0) {
    throw AppError.badRequest('Cannot delete an invoice that has payments recorded');
  }

  invoice.deletedAt = new Date();
  invoice.updatedBy = currentUser._id;
  await invoice.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'invoice',
    entityId: id,
    summary: `Deleted invoice ${invoice.number}`,
  });
}

export async function updateInvoiceStatus(
  id: string,
  newStatus: InvoiceStatus,
  currentUser: IUser,
): Promise<IInvoice> {
  const invoice = await Invoice.findOne({ _id: id, deletedAt: null });
  if (!invoice) {
    throw AppError.notFound('Invoice not found');
  }

  invoice.status = newStatus;
  invoice.updatedBy = currentUser._id;
  await invoice.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'status_change',
    entity: 'invoice',
    entityId: invoice.id,
    summary: `Changed status of invoice ${invoice.number} to ${newStatus}`,
  });

  return invoice;
}

export async function addPaymentToInvoice(
  invoiceId: string,
  paymentData: {
    amount: number;
    date?: string;
    mode: PaymentMode;
    reference?: string;
    notes?: string;
  },
  currentUser: IUser,
): Promise<{ payment: IPayment; invoice: IInvoice }> {
  return withTransaction(async (session) => {
    const invoice = await Invoice.findOne({ _id: invoiceId, deletedAt: null }).session(
      session || null,
    );
    if (!invoice) {
      throw AppError.notFound('Invoice not found');
    }

    if (invoice.status === 'cancelled') {
      throw AppError.badRequest('Cannot record payment on a cancelled invoice');
    }

    // Money math balance calculation and overpayment guard
    const balanceCalc = calculatePaymentBalance(
      invoice.total,
      invoice.paidAmount,
      paymentData.amount,
    );

    const paymentDate = paymentData.date ? new Date(paymentData.date) : new Date();
    const receiptNumber = await getNextDocumentNumber(
      'receipt',
      paymentDate.getFullYear(),
      session,
    );

    const payments = await Payment.create(
      [
        {
          receiptNumber,
          invoiceId: invoice._id,
          clientId: invoice.clientId,
          amount: paymentData.amount,
          date: paymentDate,
          mode: paymentData.mode,
          reference: paymentData.reference || '',
          notes: paymentData.notes || '',
          createdBy: currentUser._id,
          updatedBy: currentUser._id,
        },
      ],
      { session: session || undefined },
    );
    const payment = payments[0];

    invoice.paidAmount = balanceCalc.newPaidAmount;
    invoice.balance = balanceCalc.balance;
    invoice.status = balanceCalc.status;
    invoice.updatedBy = currentUser._id;
    await invoice.save({ session: session || undefined });

    await logActivity({
      userId: currentUser._id,
      userEmail: currentUser.email,
      action: 'payment',
      entity: 'payment',
      entityId: payment.id,
      summary: `Recorded payment of ₹${payment.amount / 100} for invoice ${invoice.number} (Receipt ${receiptNumber})`,
      metadata: { invoiceId: invoice.id, receiptNumber },
    });

    if (balanceCalc.status === 'paid') {
      await createNotification({
        title: 'Invoice Paid in Full',
        message: `Invoice ${invoice.number} for ${invoice.clientSnapshot.name} is fully paid`,
        type: 'info',
        entityType: 'invoice',
        entityId: invoice.id,
      });
    }

    return { payment, invoice };
  });
}
