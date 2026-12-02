import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';
import {
  IGlossaryItem,
  IServiceLine,
  IHostingBlock,
  IPaymentScheduleItem,
  ITimelineItem,
  ITermItem,
} from './QuotationTemplate';

export type QuotationStatus = 'draft' | 'sent' | 'viewed' | 'accepted' | 'rejected' | 'expired';

export interface IClientSnapshot {
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  city?: string;
  address?: string;
  gstin?: string;
}

export interface IQuotation extends Document {
  _id: Types.ObjectId;
  number: string;
  version: number;
  status: QuotationStatus;
  clientId: Types.ObjectId;
  clientSnapshot: IClientSnapshot;
  templateId?: Types.ObjectId;
  title: string;
  subtitle: string;
  issueDate: Date;
  validDays: number;
  validUntil: Date;
  projectTitle: string;
  websiteTypes: string[];
  meetingNotes: string;
  whatYouGet: string[];
  glossary: IGlossaryItem[];
  serviceLines: IServiceLine[];
  discount: number;
  gstEnabled: boolean;
  gstRate: number;
  gstAmount: number;
  servicesTotal: number;
  hostingBlock?: IHostingBlock;
  grandTotal: number;
  paymentSchedule: IPaymentScheduleItem[];
  timeline: ITimelineItem[];
  terms: ITermItem[];
  footnotes: string[];
  acceptedAt?: Date;
  rejectedReason?: string;
  history: Array<Record<string, unknown>>;
  convertedProjectId?: Types.ObjectId;
  convertedInvoiceId?: Types.ObjectId;
  deletedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clientSnapshotSchema = new Schema<IClientSnapshot>(
  {
    name: { type: String, required: true },
    contactPerson: { type: String, default: '' },
    phone: { type: String, default: '' },
    email: { type: String, default: '' },
    city: { type: String, default: '' },
    address: { type: String, default: '' },
    gstin: { type: String, default: '' },
  },
  { _id: false },
);

const quotationSchema = new Schema<IQuotation>(
  {
    number: { type: String, required: true, index: true },
    version: { type: Number, default: 1, required: true },
    status: {
      type: String,
      enum: ['draft', 'sent', 'viewed', 'accepted', 'rejected', 'expired'],
      default: 'draft',
      required: true,
      index: true,
    },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    clientSnapshot: { type: clientSnapshotSchema, required: true },
    templateId: { type: Schema.Types.ObjectId, ref: 'QuotationTemplate' },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    issueDate: { type: Date, default: Date.now },
    validDays: { type: Number, default: 14 },
    validUntil: { type: Date, required: true },
    projectTitle: { type: String, default: '' },
    websiteTypes: { type: [String], default: [] },
    meetingNotes: { type: String, default: '' },
    whatYouGet: { type: [String], default: [] },
    glossary: [
      {
        term: { type: String, required: true },
        text: { type: String, required: true },
        _id: false,
      },
    ],
    serviceLines: [
      {
        title: { type: String, required: true },
        description: { type: String, default: '' },
        amount: { type: Number, required: true },
        _id: false,
      },
    ],
    discount: { type: Number, default: 0 },
    gstEnabled: { type: Boolean, default: false },
    gstRate: { type: Number, default: 18 },
    gstAmount: { type: Number, default: 0 },
    servicesTotal: { type: Number, default: 0 },
    hostingBlock: {
      providerName: { type: String, default: '' },
      periodLabel: { type: String, default: '' },
      lines: [
        {
          title: { type: String, required: true },
          description: { type: String, default: '' },
          regularPrice: { type: Number },
          price: { type: Number, required: true },
          _id: false,
        },
      ],
      taxesLabel: { type: String },
      taxes: { type: Number },
      regularTotal: { type: Number },
      total: { type: Number, default: 0 },
      _id: false,
    },
    grandTotal: { type: Number, required: true },
    paymentSchedule: [
      {
        label: { type: String, required: true },
        percent: { type: Number, required: true },
        amount: { type: Number, required: true },
        when: { type: String, required: true },
        _id: false,
      },
    ],
    timeline: [
      {
        phase: { type: String, required: true },
        activities: { type: String, required: true },
        duration: { type: String, required: true },
        _id: false,
      },
    ],
    terms: [
      {
        heading: { type: String, required: true },
        text: { type: String, required: true },
        _id: false,
      },
    ],
    footnotes: { type: [String], default: [] },
    acceptedAt: { type: Date },
    rejectedReason: { type: String },
    history: [{ type: Schema.Types.Mixed }],
    convertedProjectId: { type: Schema.Types.ObjectId, ref: 'Project' },
    convertedInvoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    deletedAt: { type: Date, default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

quotationSchema.index({ number: 1, version: 1 });
quotationSchema.index({ clientId: 1, deletedAt: 1 });
quotationSchema.index({ status: 1, validUntil: 1 });
quotationSchema.index({ createdAt: -1 });

configureModelTransform(quotationSchema);

export const Quotation = model<IQuotation>('Quotation', quotationSchema);
