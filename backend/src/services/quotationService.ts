import { Types } from 'mongoose';
import { Quotation, IQuotation, QuotationStatus } from '../models/Quotation';
import { Client } from '../models/Client';
import { Project, IProject } from '../models/Project';
import { Invoice, IInvoice } from '../models/Invoice';
import { IUser } from '../models/User';
import { Setting } from '../models/Setting';
import { AppError } from '../errors';
import { withTransaction } from '../db';
import { getNextDocumentNumber } from '../utils/numbering';
import { calculateQuotationTotals } from '../utils/money';
import { logActivity } from './activityService';
import { createNotification } from './notificationService';

export interface ListQuotationsQuery {
  page?: number;
  limit?: number;
  status?: string;
  clientId?: string;
  from?: string;
  to?: string;
  sort?: string;
  q?: string;
}

export async function listQuotations(query: ListQuotationsQuery): Promise<{
  quotations: IQuotation[];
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
      { title: { $regex: escaped, $options: 'i' } },
      { 'clientSnapshot.name': { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { createdAt: -1 };

  const [quotations, total] = await Promise.all([
    Quotation.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Quotation.countDocuments(filter),
  ]);

  return {
    quotations: quotations as unknown as IQuotation[],
    meta: { page, limit, total },
  };
}

export async function getQuotationById(id: string): Promise<IQuotation> {
  const quotation = await Quotation.findOne({ _id: id, deletedAt: null });
  if (!quotation) {
    throw AppError.notFound('Quotation not found');
  }

  // Check auto-expiration if validUntil has passed and status is sent/viewed
  if (
    (quotation.status === 'sent' || quotation.status === 'viewed') &&
    quotation.validUntil < new Date()
  ) {
    quotation.status = 'expired';
    await quotation.save();
  }

  return quotation;
}

export async function createQuotation(
  data: Partial<IQuotation> & { clientId: string },
  currentUser: IUser,
): Promise<IQuotation> {
  const client = await Client.findOne({ _id: data.clientId, deletedAt: null });
  if (!client) {
    throw AppError.notFound('Client not found');
  }

  // Calculate totals strictly on the server
  const totals = calculateQuotationTotals({
    serviceLines: data.serviceLines || [],
    hostingTotal: data.hostingBlock?.total,
    discount: data.discount,
    gstEnabled: data.gstEnabled,
    gstRate: data.gstRate,
  });

  const issueDate = data.issueDate ? new Date(data.issueDate) : new Date();
  const validDays = data.validDays || 14;
  const validUntil = new Date(issueDate.getTime() + validDays * 24 * 60 * 60 * 1000);

  // Generate atomic quotation number
  const number = await getNextDocumentNumber('quotation', issueDate.getFullYear());

  const quotation = await Quotation.create({
    ...data,
    number,
    version: 1,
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
    validDays,
    validUntil,
    servicesTotal: totals.servicesTotal,
    discount: totals.discount,
    gstEnabled: Boolean(data.gstEnabled),
    gstRate: data.gstRate ?? 18,
    gstAmount: totals.gstAmount,
    grandTotal: totals.grandTotal,
    deletedAt: null,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'quotation',
    entityId: quotation.id,
    summary: `Created quotation ${quotation.number} for ${client.name}`,
  });

  return quotation;
}

export async function updateQuotation(
  id: string,
  data: Partial<IQuotation>,
  currentUser: IUser,
): Promise<IQuotation> {
  const quotation = await Quotation.findOne({ _id: id, deletedAt: null });
  if (!quotation) {
    throw AppError.notFound('Quotation not found');
  }

  if (quotation.status === 'accepted') {
    throw AppError.badRequest(
      'Accepted quotation cannot be modified directly. Create a revision instead.',
    );
  }

  if (
    data.serviceLines ||
    data.hostingBlock ||
    data.discount !== undefined ||
    data.gstEnabled !== undefined ||
    data.gstRate !== undefined
  ) {
    const totals = calculateQuotationTotals({
      serviceLines: data.serviceLines || quotation.serviceLines,
      hostingTotal: data.hostingBlock?.total ?? quotation.hostingBlock?.total,
      discount: data.discount !== undefined ? data.discount : quotation.discount,
      gstEnabled: data.gstEnabled !== undefined ? data.gstEnabled : quotation.gstEnabled,
      gstRate: data.gstRate !== undefined ? data.gstRate : quotation.gstRate,
    });
    quotation.servicesTotal = totals.servicesTotal;
    quotation.discount = totals.discount;
    quotation.gstAmount = totals.gstAmount;
    quotation.grandTotal = totals.grandTotal;
  }

  Object.assign(quotation, data);
  quotation.updatedBy = currentUser._id;
  await quotation.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'quotation',
    entityId: quotation.id,
    summary: `Updated quotation ${quotation.number}`,
  });

  return quotation;
}

export async function deleteQuotation(id: string, currentUser: IUser): Promise<void> {
  const quotation = await Quotation.findOne({ _id: id, deletedAt: null });
  if (!quotation) {
    throw AppError.notFound('Quotation not found');
  }

  quotation.deletedAt = new Date();
  quotation.updatedBy = currentUser._id;
  await quotation.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'quotation',
    entityId: id,
    summary: `Deleted quotation ${quotation.number}`,
  });
}

export async function updateQuotationStatus(
  id: string,
  newStatus: QuotationStatus,
  reason: string | undefined,
  currentUser: IUser,
): Promise<IQuotation> {
  const quotation = await Quotation.findOne({ _id: id, deletedAt: null });
  if (!quotation) {
    throw AppError.notFound('Quotation not found');
  }

  // Validate status transitions
  const current = quotation.status;
  if (current === newStatus) {
    return quotation;
  }

  if (current === 'accepted' && newStatus !== 'accepted') {
    throw AppError.badRequest('An accepted quotation cannot transition to any other status');
  }

  if (current === 'rejected' && newStatus === 'accepted') {
    throw AppError.badRequest('A rejected quotation cannot be accepted. Create a new revision.');
  }

  if (current === 'expired' && newStatus === 'accepted') {
    throw AppError.badRequest(
      'An expired quotation cannot be accepted. Renew validity or create a revision.',
    );
  }

  quotation.status = newStatus;
  if (newStatus === 'accepted') {
    quotation.acceptedAt = new Date();
    await createNotification({
      title: 'Quotation Accepted!',
      message: `Quotation ${quotation.number} for ${quotation.clientSnapshot.name} was accepted`,
      type: 'quotation_accepted',
      entityType: 'quotation',
      entityId: quotation.id,
    });
  } else if (newStatus === 'rejected') {
    quotation.rejectedReason = reason || '';
  }

  quotation.updatedBy = currentUser._id;
  await quotation.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'status_change',
    entity: 'quotation',
    entityId: quotation.id,
    summary: `Changed status of quotation ${quotation.number} to ${newStatus}`,
  });

  return quotation;
}

export async function duplicateQuotation(id: string, currentUser: IUser): Promise<IQuotation> {
  const original = await Quotation.findOne({ _id: id, deletedAt: null });
  if (!original) {
    throw AppError.notFound('Quotation not found');
  }

  const issueDate = new Date();
  const validUntil = new Date(issueDate.getTime() + original.validDays * 24 * 60 * 60 * 1000);
  const newNumber = await getNextDocumentNumber('quotation', issueDate.getFullYear());

  const copy = await Quotation.create({
    number: newNumber,
    version: 1,
    status: 'draft',
    clientId: original.clientId,
    clientSnapshot: original.clientSnapshot,
    templateId: original.templateId,
    title: original.title,
    subtitle: original.subtitle,
    issueDate,
    validDays: original.validDays,
    validUntil,
    projectTitle: original.projectTitle,
    websiteTypes: original.websiteTypes,
    meetingNotes: original.meetingNotes,
    whatYouGet: original.whatYouGet,
    glossary: original.glossary,
    serviceLines: original.serviceLines,
    discount: original.discount,
    gstEnabled: original.gstEnabled,
    gstRate: original.gstRate,
    gstAmount: original.gstAmount,
    servicesTotal: original.servicesTotal,
    hostingBlock: original.hostingBlock,
    grandTotal: original.grandTotal,
    paymentSchedule: original.paymentSchedule,
    timeline: original.timeline,
    terms: original.terms,
    footnotes: original.footnotes,
    deletedAt: null,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'duplicate',
    entity: 'quotation',
    entityId: copy.id,
    summary: `Duplicated quotation ${original.number} as new quotation ${copy.number}`,
  });

  return copy;
}

export async function createQuotationRevision(id: string, currentUser: IUser): Promise<IQuotation> {
  const original = await Quotation.findOne({ _id: id, deletedAt: null });
  if (!original) {
    throw AppError.notFound('Quotation not found');
  }

  // Push current version snapshot into history
  const snapshot = {
    version: original.version,
    status: original.status,
    grandTotal: original.grandTotal,
    serviceLines: original.serviceLines,
    revisedAt: new Date(),
    revisedBy: currentUser._id,
  };

  original.version += 1;
  original.status = 'draft';
  original.history.push(snapshot);
  original.updatedBy = currentUser._id;
  await original.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'revision',
    entity: 'quotation',
    entityId: original.id,
    summary: `Created revision v${original.version} of quotation ${original.number}`,
  });

  return original;
}

export async function convertQuotation(
  id: string,
  currentUser: IUser,
): Promise<{ project: IProject; invoice: IInvoice }> {
  const quotation = await Quotation.findOne({ _id: id, deletedAt: null });
  if (!quotation) {
    throw AppError.notFound('Quotation not found');
  }

  // Idempotency: if already converted, return existing project & invoice
  if (quotation.convertedProjectId && quotation.convertedInvoiceId) {
    const [existingProject, existingInvoice] = await Promise.all([
      Project.findById(quotation.convertedProjectId),
      Invoice.findById(quotation.convertedInvoiceId),
    ]);
    if (existingProject && existingInvoice) {
      return { project: existingProject, invoice: existingInvoice };
    }
  }

  if (quotation.status !== 'accepted') {
    throw AppError.badRequest('Only accepted quotations can be converted to a project');
  }

  return withTransaction(async (session) => {
    // 1. Build milestones from paymentSchedule
    const milestones = quotation.paymentSchedule.map((item, idx) => ({
      id: `milestone-${idx + 1}`,
      title: item.label,
      amount: item.amount,
      dueDate: new Date(Date.now() + (idx + 1) * 14 * 24 * 60 * 60 * 1000),
      status: 'pending' as const,
      invoiceId: undefined,
    }));

    // 2. Create Project
    const projects = await Project.create(
      [
        {
          name: quotation.projectTitle || quotation.title,
          clientId: quotation.clientId,
          quotationId: quotation._id,
          status: 'planning',
          startDate: new Date(),
          dueDate: milestones.length > 0 ? milestones[milestones.length - 1].dueDate : undefined,
          assignedTo: [currentUser._id],
          budget: quotation.grandTotal,
          progress: 0,
          milestones,
          tasks: [],
          links: [],
          tech: { stack: [] },
          notes: quotation.meetingNotes || '',
          createdBy: currentUser._id,
          updatedBy: currentUser._id,
        },
      ],
      { session: session || undefined },
    );
    const project = projects[0];

    // 3. Create Advance Invoice from first milestone
    const advanceMilestone = milestones[0];
    const advanceAmount = advanceMilestone ? advanceMilestone.amount : quotation.grandTotal;

    const invoiceNumber = await getNextDocumentNumber('invoice', new Date().getFullYear(), session);
    const settings = await Setting.findOne()
      .session(session || null)
      .lean();

    const invoices = await Invoice.create(
      [
        {
          number: invoiceNumber,
          status: 'sent',
          clientId: quotation.clientId,
          clientSnapshot: quotation.clientSnapshot,
          projectId: project._id,
          quotationId: quotation._id,
          milestoneId: advanceMilestone ? advanceMilestone.id : undefined,
          issueDate: new Date(),
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          items: [
            {
              title: advanceMilestone ? advanceMilestone.title : 'Advance Payment',
              description: `Advance payment for ${project.name}`,
              qty: 1,
              rate: advanceAmount,
              amount: advanceAmount,
            },
          ],
          discount: 0,
          gstEnabled: false,
          gstRate: 0,
          gstAmount: 0,
          total: advanceAmount,
          paidAmount: 0,
          balance: advanceAmount,
          notes: 'Thank you for choosing Kodeara.',
          paymentDetailsSnapshot: settings?.paymentDetails,
          createdBy: currentUser._id,
          updatedBy: currentUser._id,
        },
      ],
      { session: session || undefined },
    );
    const invoice = invoices[0];

    // 4. Update milestone in project with invoiceId
    if (project.milestones.length > 0) {
      project.milestones[0].invoiceId = invoice._id;
      project.milestones[0].status = 'invoiced';
      await project.save({ session: session || undefined });
    }

    // 5. Update quotation with converted references
    quotation.convertedProjectId = project._id;
    quotation.convertedInvoiceId = invoice._id;
    quotation.updatedBy = currentUser._id;
    await quotation.save({ session: session || undefined });

    await logActivity({
      userId: currentUser._id,
      userEmail: currentUser.email,
      action: 'convert',
      entity: 'quotation',
      entityId: quotation.id,
      summary: `Converted quotation ${quotation.number} to Project ${project.name} and Invoice ${invoice.number}`,
      metadata: { projectId: project.id, invoiceId: invoice.id },
    });

    return { project, invoice };
  });
}
