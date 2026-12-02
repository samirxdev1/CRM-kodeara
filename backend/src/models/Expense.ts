import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface IExpense extends Document {
  _id: Types.ObjectId;
  title: string;
  amount: number; // in paise
  category: string;
  date: Date;
  projectId?: Types.ObjectId;
  paymentMode: string;
  receiptUrl?: string;
  notes?: string;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true },
    category: { type: String, required: true, trim: true, index: true },
    date: { type: Date, default: Date.now, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    paymentMode: { type: String, default: 'upi' },
    receiptUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

expenseSchema.index({ category: 1, date: -1 });

configureModelTransform(expenseSchema);

export const Expense = model<IExpense>('Expense', expenseSchema);
