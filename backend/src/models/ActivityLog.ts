import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface IActivityLog extends Document {
  _id: Types.ObjectId;
  userId?: Types.ObjectId;
  userEmail?: string;
  action: string;
  entity: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    userEmail: { type: String, default: 'system' },
    action: { type: String, required: true, index: true },
    entity: { type: String, required: true, index: true },
    entityId: { type: String },
    summary: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  {
    timestamps: true,
  },
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ entity: 1, entityId: 1 });

configureModelTransform(activityLogSchema);

export const ActivityLog = model<IActivityLog>('ActivityLog', activityLogSchema);
