import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface IClient extends Document {
  _id: Types.ObjectId;
  name: string;
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  address?: string;
  gstin?: string;
  notes?: string;
  deletedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clientSchema = new Schema<IClient>(
  {
    name: { type: String, required: true, trim: true },
    contactPerson: { type: String, default: '', trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    phone: { type: String, default: '', trim: true },
    city: { type: String, default: '', trim: true },
    address: { type: String, default: '', trim: true },
    gstin: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    deletedAt: { type: Date, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

clientSchema.index({ name: 1 });
clientSchema.index({ email: 1 });
clientSchema.index({ deletedAt: 1 });
clientSchema.index({ name: 'text', email: 'text', contactPerson: 'text', city: 'text' });

configureModelTransform(clientSchema);

export const Client = model<IClient>('Client', clientSchema);
