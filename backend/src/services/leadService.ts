import { randomUUID } from 'crypto';
import { Types } from 'mongoose';
import { Lead, ILead, LeadStage, ActivityType } from '../models/Lead';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { logActivity } from './activityService';
import { createNotification } from './notificationService';

export interface ListLeadsQuery {
  page?: number;
  limit?: number;
  stage?: string;
  source?: string;
  assignedTo?: string;
  sort?: string;
  q?: string;
}

export async function listLeads(query: ListLeadsQuery): Promise<{
  leads: ILead[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.stage) {
    filter.stage = query.stage;
  }
  if (query.source) {
    filter.source = query.source;
  }
  if (query.assignedTo && Types.ObjectId.isValid(query.assignedTo)) {
    filter.assignedTo = new Types.ObjectId(query.assignedTo);
  }

  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { name: { $regex: escaped, $options: 'i' } },
      { company: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
      { phone: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { createdAt: -1 };

  const [leads, total] = await Promise.all([
    Lead.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Lead.countDocuments(filter),
  ]);

  return {
    leads: leads as unknown as ILead[],
    meta: { page, limit, total },
  };
}

export async function getLeadById(id: string): Promise<ILead> {
  const lead = await Lead.findById(id);
  if (!lead) {
    throw AppError.notFound('Lead not found');
  }
  return lead;
}

export async function createLead(data: Partial<ILead>, currentUser?: IUser): Promise<ILead> {
  const lead = await Lead.create({
    ...data,
    createdBy: currentUser?._id,
    updatedBy: currentUser?._id,
  });

  if (currentUser) {
    await logActivity({
      userId: currentUser._id,
      userEmail: currentUser.email,
      action: 'create',
      entity: 'lead',
      entityId: lead.id,
      summary: `Created lead ${lead.title} (${lead.name})`,
    });
  }

  return lead;
}

export async function updateLead(
  id: string,
  data: Partial<ILead>,
  currentUser: IUser,
): Promise<ILead> {
  const lead = await Lead.findById(id);
  if (!lead) {
    throw AppError.notFound('Lead not found');
  }

  Object.assign(lead, data);
  lead.updatedBy = currentUser._id;
  await lead.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'lead',
    entityId: lead.id,
    summary: `Updated lead ${lead.title}`,
  });

  return lead;
}

export async function deleteLead(id: string, currentUser: IUser): Promise<void> {
  const lead = await Lead.findByIdAndDelete(id);
  if (!lead) {
    throw AppError.notFound('Lead not found');
  }

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'lead',
    entityId: id,
    summary: `Deleted lead ${lead.title}`,
  });
}

export async function updateLeadStage(
  id: string,
  stage: LeadStage,
  lostReason: string | undefined,
  currentUser: IUser,
): Promise<ILead> {
  const lead = await Lead.findById(id);
  if (!lead) {
    throw AppError.notFound('Lead not found');
  }

  lead.stage = stage;
  if (stage === 'lost') {
    lead.lostReason = lostReason || '';
  }
  lead.updatedBy = currentUser._id;
  await lead.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'status_change',
    entity: 'lead',
    entityId: lead.id,
    summary: `Changed lead ${lead.title} stage to ${stage}`,
  });

  return lead;
}

export async function addLeadActivity(
  id: string,
  data: {
    type: ActivityType;
    summary: string;
    details?: string;
  },
  currentUser: IUser,
): Promise<ILead> {
  const lead = await Lead.findById(id);
  if (!lead) {
    throw AppError.notFound('Lead not found');
  }

  const newActivity = {
    id: randomUUID(),
    type: data.type,
    summary: data.summary,
    details: data.details || '',
    timestamp: new Date(),
    createdBy: currentUser._id,
  };

  lead.activities.unshift(newActivity);
  lead.updatedBy = currentUser._id;
  await lead.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'activity_added',
    entity: 'lead',
    entityId: lead.id,
    summary: `Added activity (${data.type}) to lead ${lead.title}`,
  });

  return lead;
}

export async function createPublicLead(data: {
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  title?: string;
  message?: string;
  website_url?: string; // honeypot
}): Promise<ILead> {
  // Honeypot check: If bot filled the hidden honeypot, reject silently
  if (data.website_url) {
    throw AppError.badRequest('Invalid submission');
  }

  const title =
    data.title || `Inquiry from ${data.name}${data.company ? ` (${data.company})` : ''}`;

  const lead = await Lead.create({
    title,
    name: data.name,
    email: data.email || '',
    phone: data.phone || '',
    company: data.company || '',
    source: 'website',
    stage: 'new',
    notes: data.message || '',
    activities: [
      {
        id: randomUUID(),
        type: 'note',
        summary: 'Website inquiry received',
        details: data.message || 'Submitted via public contact form',
        timestamp: new Date(),
      },
    ],
  });

  await logActivity({
    action: 'create',
    entity: 'lead',
    entityId: lead.id,
    summary: `New website lead received: ${lead.name}`,
    metadata: { source: 'website', email: lead.email },
  });

  // Create in-app notification
  await createNotification({
    title: 'New Website Lead',
    message: `${lead.name} submitted an inquiry via the website`,
    type: 'lead_received',
    entityType: 'lead',
    entityId: lead.id,
  });

  return lead;
}
