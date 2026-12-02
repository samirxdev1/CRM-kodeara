import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface IRefreshToken extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  family: string;
  expiresAt: Date;
  revokedAt?: Date;
  replacedByTokenHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, index: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    revokedAt: { type: Date },
    replacedByTokenHash: { type: String },
  },
  {
    timestamps: true,
  },
);

refreshTokenSchema.index({ userId: 1, family: 1 });

configureModelTransform(refreshTokenSchema);

export const RefreshToken = model<IRefreshToken>('RefreshToken', refreshTokenSchema);
