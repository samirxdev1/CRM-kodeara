import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface ICounter extends Document {
  _id: Types.ObjectId;
  type: string;
  year: number;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
}

const counterSchema = new Schema<ICounter>(
  {
    type: { type: String, required: true },
    year: { type: Number, required: true },
    seq: { type: Number, default: 0 },
  },
  {
    timestamps: true,
  },
);

counterSchema.index({ type: 1, year: 1 }, { unique: true });

configureModelTransform(counterSchema);

export const Counter = model<ICounter>('Counter', counterSchema);
