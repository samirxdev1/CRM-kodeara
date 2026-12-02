import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface IGlossaryItem {
  term: string;
  text: string;
}

export interface IServiceLine {
  title: string;
  description: string;
  amount: number; // in paise
}

export interface IHostingLine {
  title: string;
  description: string;
  regularPrice?: number; // paise
  price: number; // paise
}

export interface IHostingBlock {
  providerName: string;
  periodLabel: string;
  lines: IHostingLine[];
  taxesLabel?: string;
  taxes?: number;
  regularTotal?: number;
  total: number; // paise
}

export interface IPaymentScheduleItem {
  label: string;
  percent: number;
  amount: number; // paise
  when: string;
}

export interface ITimelineItem {
  phase: string;
  activities: string;
  duration: string;
}

export interface ITermItem {
  heading: string;
  text: string;
}

export interface IQuotationTemplate extends Document {
  _id: Types.ObjectId;
  title: string;
  description: string;
  whatYouGet: string[];
  glossary: IGlossaryItem[];
  serviceLines: IServiceLine[];
  hostingBlock?: IHostingBlock;
  paymentSchedule: IPaymentScheduleItem[];
  timeline: ITimelineItem[];
  terms: ITermItem[];
  footnotes: string[];
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const quotationTemplateSchema = new Schema<IQuotationTemplate>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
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
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

configureModelTransform(quotationTemplateSchema);

export const QuotationTemplate = model<IQuotationTemplate>(
  'QuotationTemplate',
  quotationTemplateSchema,
);
