import { Types } from 'mongoose';
import { Renewal, IRenewal } from '../models/Renewal';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { logActivity } from './activityService';

export interface ListRenewalsQuery {
  page?: number;
  limit?: number;
  dueWithinDays?: number;
  status?: string;
  clientId?: string;
  sort?: string;
}

export async function listRenewals(query: ListRenewalsQuery): Promise<{
  renewals: IRenewal[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.status) {
    filter.status = query.status;
  }
  if (query.clientId && Types.ObjectId.isValid(query.clientId)) {
    filter.clientId = new Types.ObjectId(query.clientId);
  }

  if (query.dueWithinDays) {
    const now = new Date();
    const future = new Date(now.getTime() + query.dueWithinDays * 24 * 60 * 60 * 1000);
    filter.renewalDate = { $gte: now, $lte: future };
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { renewalDate: 1 };

  const [renewals, total] = await Promise.all([
    Renewal.find(filter)
      .populate('clientId', 'name email phone')
      .populate('projectId', 'name')
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean(),
    Renewal.countDocuments(filter),
  ]);

  return {
    renewals: renewals as unknown as IRenewal[],
    meta: { page, limit, total },
  };
}

export async function getRenewalById(id: string): Promise<IRenewal> {
  const renewal = await Renewal.findById(id);
  if (!renewal) {
    throw AppError.notFound('Renewal not found');
  }
  return renewal;
}

export async function createRenewal(
  data: Partial<IRenewal> & { clientId: string },
  currentUser: IUser,
): Promise<IRenewal> {
  const renewal = await Renewal.create({
    ...data,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'renewal',
    entityId: renewal.id,
    summary: `Created renewal '${renewal.title}' (${renewal.type})`,
  });

  return renewal;
}

export async function updateRenewal(
  id: string,
  data: Partial<IRenewal>,
  currentUser: IUser,
): Promise<IRenewal> {
  const renewal = await Renewal.findById(id);
  if (!renewal) {
    throw AppError.notFound('Renewal not found');
  }

  Object.assign(renewal, data);
  renewal.updatedBy = currentUser._id;
  await renewal.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'renewal',
    entityId: renewal.id,
    summary: `Updated renewal '${renewal.title}'`,
  });

  return renewal;
}

export async function deleteRenewal(id: string, currentUser: IUser): Promise<void> {
  const renewal = await Renewal.findByIdAndDelete(id);
  if (!renewal) {
    throw AppError.notFound('Renewal not found');
  }

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'renewal',
    entityId: id,
    summary: `Deleted renewal '${renewal.title}'`,
  });
}
