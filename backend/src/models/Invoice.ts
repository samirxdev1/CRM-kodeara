import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';
import { IClientSnapshot } from './Quotation';

export type InvoiceStatus = 'draft' | 'sent' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';

export interface IInvoiceItem {
  title: string;
  description: string;
  qty: number;
  rate: number; // in paise
  amount: number; // in paise
}

export interface IInvoice extends Document {
  _id: Types.ObjectId;
  number: string;
  status: InvoiceStatus;
  clientId: Types.ObjectId;
  clientSnapshot: IClientSnapshot;
  projectId?: Types.ObjectId;
  quotationId?: Types.ObjectId;
  milestoneId?: string;
  issueDate: Date;
  dueDate: Date;
  items: IInvoiceItem[];
  discount: number; // in paise
  gstEnabled: boolean;
  gstRate: number;
  gstAmount: number; // in paise
  total: number; // in paise
  paidAmount: number; // in paise
  balance: number; // in paise
  notes?: string;
  paymentDetailsSnapshot?: Record<string, unknown>;
  deletedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceItemSchema = new Schema<IInvoiceItem>(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    qty: { type: Number, required: true, default: 1 },
    rate: { type: Number, required: true },
    amount: { type: Number, required: true },
  },
  { _id: false },
);

const invoiceSchema = new Schema<IInvoice>(
  {
    number: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'],
      default: 'draft',
      required: true,
      index: true,
    },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    clientSnapshot: { type: Schema.Types.Mixed, required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    quotationId: { type: Schema.Types.ObjectId, ref: 'Quotation' },
    milestoneId: { type: String },
    issueDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    items: { type: [invoiceItemSchema], required: true },
    discount: { type: Number, default: 0 },
    gstEnabled: { type: Boolean, default: false },
    gstRate: { type: Number, default: 18 },
    gstAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    balance: { type: Number, required: true },
    notes: { type: String, default: '' },
    paymentDetailsSnapshot: { type: Schema.Types.Mixed },
    deletedAt: { type: Date, default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

invoiceSchema.index({ clientId: 1, deletedAt: 1 });
invoiceSchema.index({ status: 1, dueDate: 1 });
invoiceSchema.index({ createdAt: -1 });

configureModelTransform(invoiceSchema);

export const Invoice = model<IInvoice>('Invoice', invoiceSchema);
