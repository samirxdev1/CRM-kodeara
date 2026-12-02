import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface IApiKey extends Document {
  _id: Types.ObjectId;
  name: string;
  keyHash: string;
  keyPrefix: string;
  role: string;
  lastUsedAt?: Date;
  expiresAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const apiKeySchema = new Schema<IApiKey>(
  {
    name: { type: String, required: true, trim: true },
    keyHash: { type: String, required: true, unique: true, index: true },
    keyPrefix: { type: String, required: true },
    role: { type: String, default: 'lead_creator' },
    lastUsedAt: { type: Date },
    expiresAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

configureModelTransform(apiKeySchema);

export const ApiKey = model<IApiKey>('ApiKey', apiKeySchema);
