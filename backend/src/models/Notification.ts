import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export type NotificationType =
  'quotation_accepted' | 'invoice_overdue' | 'renewal_due' | 'task_due' | 'lead_received' | 'info';

export interface INotification extends Document {
  _id: Types.ObjectId;
  userId?: Types.ObjectId; // null means broadcast to all admins/founders
  title: string;
  message: string;
  type: NotificationType;
  entityType?: string;
  entityId?: string;
  read: boolean;
  readAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'quotation_accepted',
        'invoice_overdue',
        'renewal_due',
        'task_due',
        'lead_received',
        'info',
      ],
      default: 'info',
    },
    entityType: { type: String },
    entityId: { type: String },
    read: { type: Boolean, default: false, index: true },
    readAt: { type: Date },
  },
  {
    timestamps: true,
  },
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

configureModelTransform(notificationSchema);

export const Notification = model<INotification>('Notification', notificationSchema);
