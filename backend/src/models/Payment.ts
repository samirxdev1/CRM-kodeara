import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export type PaymentMode = 'upi' | 'bank' | 'cash' | 'cheque' | 'other';

export interface IPayment extends Document {
  _id: Types.ObjectId;
  receiptNumber: string;
  invoiceId: Types.ObjectId;
  clientId: Types.ObjectId;
  amount: number; // in paise
  date: Date;
  mode: PaymentMode;
  reference: string;
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    receiptNumber: { type: String, required: true, unique: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true, index: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    amount: { type: Number, required: true },
    date: { type: Date, default: Date.now },
    mode: {
      type: String,
      enum: ['upi', 'bank', 'cash', 'cheque', 'other'],
      required: true,
    },
    reference: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

paymentSchema.index({ date: -1 });
paymentSchema.index({ mode: 1 });

configureModelTransform(paymentSchema);

export const Payment = model<IPayment>('Payment', paymentSchema);
