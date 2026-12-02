import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export type LeadStage = 'new' | 'meeting' | 'quotation_sent' | 'negotiation' | 'won' | 'lost';
export type ActivityType = 'call' | 'meeting' | 'note' | 'whatsapp' | 'email';

export interface ILeadActivity {
  id: string;
  type: ActivityType;
  summary: string;
  details?: string;
  timestamp: Date;
  createdBy?: Types.ObjectId;
}

export interface ILead extends Document {
  _id: Types.ObjectId;
  title: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  source: string;
  stage: LeadStage;
  value: number; // in paise
  assignedTo?: Types.ObjectId;
  lostReason?: string;
  notes?: string;
  activities: ILeadActivity[];
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const activitySchema = new Schema<ILeadActivity>(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['call', 'meeting', 'note', 'whatsapp', 'email'],
      required: true,
    },
    summary: { type: String, required: true },
    details: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const leadSchema = new Schema<ILead>(
  {
    title: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    company: { type: String, default: '', trim: true },
    source: { type: String, default: 'direct', trim: true },
    stage: {
      type: String,
      enum: ['new', 'meeting', 'quotation_sent', 'negotiation', 'won', 'lost'],
      default: 'new',
      required: true,
    },
    value: { type: Number, default: 0 },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    lostReason: { type: String, default: '' },
    notes: { type: String, default: '' },
    activities: { type: [activitySchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

leadSchema.index({ stage: 1 });
leadSchema.index({ source: 1 });
leadSchema.index({ assignedTo: 1 });
leadSchema.index({ createdAt: -1 });

configureModelTransform(leadSchema);

export const Lead = model<ILead>('Lead', leadSchema);
