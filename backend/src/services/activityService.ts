import { Types } from 'mongoose';
import { ActivityLog, IActivityLog } from '../models/ActivityLog';

export interface LogActivityParams {
  userId?: Types.ObjectId | string;
  userEmail?: string;
  action: string;
  entity: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function logActivity(params: LogActivityParams): Promise<IActivityLog> {
  const userObjectId =
    params.userId && Types.ObjectId.isValid(params.userId.toString())
      ? new Types.ObjectId(params.userId.toString())
      : undefined;

  return ActivityLog.create({
    userId: userObjectId,
    userEmail: params.userEmail || 'system',
    action: params.action,
    entity: params.entity,
    entityId: params.entityId,
    summary: params.summary,
    metadata: params.metadata,
  });
}

export async function listActivities(
  page = 1,
  limit = 50,
): Promise<{
  activities: IActivityLog[];
  meta: { page: number; limit: number; total: number };
}> {
  const skip = (page - 1) * limit;
  const [activities, total] = await Promise.all([
    ActivityLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ActivityLog.countDocuments(),
  ]);

  return {
    activities: activities as unknown as IActivityLog[],
    meta: { page, limit, total },
  };
}
