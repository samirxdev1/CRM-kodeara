import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export type RenewalType = 'hosting' | 'domain' | 'ssl' | 'subscription' | 'other';
export type RenewalStatus = 'active' | 'pending' | 'renewed' | 'cancelled';

export interface IRenewal extends Document {
  _id: Types.ObjectId;
  title: string;
  type: RenewalType;
  clientId: Types.ObjectId;
  projectId?: Types.ObjectId;
  provider: string;
  renewalDate: Date;
  cost: number; // in paise
  priceToClient: number; // in paise
  status: RenewalStatus;
  autoRenew: boolean;
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const renewalSchema = new Schema<IRenewal>(
  {
    title: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['hosting', 'domain', 'ssl', 'subscription', 'other'],
      required: true,
    },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    provider: { type: String, default: '', trim: true },
    renewalDate: { type: Date, required: true, index: true },
    cost: { type: Number, default: 0 },
    priceToClient: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['active', 'pending', 'renewed', 'cancelled'],
      default: 'active',
      index: true,
    },
    autoRenew: { type: Boolean, default: false },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

renewalSchema.index({ renewalDate: 1, status: 1 });

configureModelTransform(renewalSchema);

export const Renewal = model<IRenewal>('Renewal', renewalSchema);
