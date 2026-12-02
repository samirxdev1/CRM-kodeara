import { Types } from 'mongoose';
import { Notification, INotification, NotificationType } from '../models/Notification';

export async function createNotification(params: {
  userId?: Types.ObjectId | string;
  title: string;
  message: string;
  type: NotificationType;
  entityType?: string;
  entityId?: string;
}): Promise<INotification> {
  const userObjectId =
    params.userId && Types.ObjectId.isValid(params.userId.toString())
      ? new Types.ObjectId(params.userId.toString())
      : undefined;

  return Notification.create({
    userId: userObjectId,
    title: params.title,
    message: params.message,
    type: params.type,
    entityType: params.entityType,
    entityId: params.entityId,
  });
}

export async function listNotifications(userId?: string): Promise<INotification[]> {
  const query: Record<string, unknown> = {};
  if (userId && Types.ObjectId.isValid(userId)) {
    query.$or = [{ userId: new Types.ObjectId(userId) }, { userId: null }];
  }

  return Notification.find(query).sort({ createdAt: -1 }).limit(100);
}

export async function markAllNotificationsRead(userId?: string): Promise<void> {
  const query: Record<string, unknown> = { read: false };
  if (userId && Types.ObjectId.isValid(userId)) {
    query.$or = [{ userId: new Types.ObjectId(userId) }, { userId: null }];
  }

  await Notification.updateMany(query, {
    read: true,
    readAt: new Date(),
  });
}
