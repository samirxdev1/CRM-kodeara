import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export interface ISettingCompany {
  name: string;
  tagline?: string;
  logoDataUrl?: string;
  address?: string;
  phone?: string;
  email?: string;
  instagram?: string;
  website?: string;
}

export interface ISettingDefaults {
  currency: string;
  validDays: number;
  paymentSplit: string;
  revisionRounds: number;
  supportDays: number;
  gstEnabled: boolean;
  gstRate: number;
  defaultTerms: string[];
}

export interface ISettingNumbering {
  quotationFormat: string;
  invoiceFormat: string;
  receiptFormat: string;
}

export interface ISettingPaymentDetails {
  upiId?: string;
  bankName?: string;
  accountName?: string;
  accountNumber?: string;
  ifsc?: string;
  upiQrDataUrl?: string;
}

export interface ISetting extends Document {
  _id: Types.ObjectId;
  company: ISettingCompany;
  defaults: ISettingDefaults;
  numbering: ISettingNumbering;
  paymentDetails: ISettingPaymentDetails;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const settingSchema = new Schema<ISetting>(
  {
    company: {
      name: { type: String, required: true, default: 'Kodeara' },
      tagline: { type: String, default: 'Design & Engineering Agency' },
      logoDataUrl: { type: String, default: '' },
      address: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: 'contact@kodeara.com' },
      instagram: { type: String, default: '' },
      website: { type: String, default: 'https://kodeara.com' },
    },
    defaults: {
      currency: { type: String, default: 'INR' },
      validDays: { type: Number, default: 14 },
      paymentSplit: { type: String, default: '50-50' },
      revisionRounds: { type: Number, default: 2 },
      supportDays: { type: Number, default: 30 },
      gstEnabled: { type: Boolean, default: false },
      gstRate: { type: Number, default: 18 },
      defaultTerms: {
        type: [String],
        default: [
          '50% advance before project kickoff, 50% upon completion prior to production deployment.',
          'Quotation validity is 14 days from issue date.',
          'Includes 2 revision rounds within agreed scope.',
          'Includes 30 days of post-launch bug fixing and support.',
        ],
      },
    },
    numbering: {
      quotationFormat: { type: String, default: 'KDR-{YYYY} / {NNN}' },
      invoiceFormat: { type: String, default: 'KDR-INV-{YYYY} / {NNN}' },
      receiptFormat: { type: String, default: 'KDR-RCT-{YYYY} / {NNN}' },
    },
    paymentDetails: {
      upiId: { type: String, default: '' },
      bankName: { type: String, default: '' },
      accountName: { type: String, default: '' },
      accountNumber: { type: String, default: '' },
      ifsc: { type: String, default: '' },
      upiQrDataUrl: { type: String, default: '' },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

configureModelTransform(settingSchema);

export const Setting = model<ISetting>('Setting', settingSchema);
