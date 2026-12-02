import { Schema, model, Document, Types } from 'mongoose';
import { configureModelTransform } from './base';

export type ProjectStatus =
  'planning' | 'design' | 'development' | 'review' | 'live' | 'on_hold' | 'completed';

export interface IMilestone {
  id: string;
  title: string;
  amount: number; // paise
  dueDate: Date;
  status: 'pending' | 'in_progress' | 'completed' | 'invoiced';
  invoiceId?: Types.ObjectId;
}

export interface IProjectTask {
  id: string;
  title: string;
  status: 'todo' | 'in_progress' | 'review' | 'done';
  assigneeId?: Types.ObjectId;
  dueDate?: Date;
  priority: 'low' | 'medium' | 'high' | 'urgent';
}

export interface IProjectLink {
  label: string;
  url: string;
}

export interface IProjectTech {
  stack: string[];
  hostingProvider?: string;
  hostingPlan?: string;
  domain?: string;
  hostingRenewal?: Date;
  domainRenewal?: Date;
}

export interface IProject extends Document {
  _id: Types.ObjectId;
  name: string;
  clientId: Types.ObjectId;
  quotationId?: Types.ObjectId;
  status: ProjectStatus;
  startDate?: Date;
  dueDate?: Date;
  assignedTo: Types.ObjectId[];
  budget: number; // paise
  progress: number; // 0 - 100
  milestones: IMilestone[];
  tasks: IProjectTask[];
  links: IProjectLink[];
  tech: IProjectTech;
  notes?: string;
  deletedAt?: Date;
  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const milestoneSchema = new Schema<IMilestone>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    amount: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'invoiced'],
      default: 'pending',
    },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice' },
  },
  { _id: false },
);

const projectTaskSchema = new Schema<IProjectTask>(
  {
    id: { type: String, required: true },
    title: { type: String, required: true },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'review', 'done'],
      default: 'todo',
    },
    assigneeId: { type: Schema.Types.ObjectId, ref: 'User' },
    dueDate: { type: Date },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
  },
  { _id: false },
);

const projectLinkSchema = new Schema<IProjectLink>(
  {
    label: { type: String, required: true },
    url: { type: String, required: true },
  },
  { _id: false },
);

const projectTechSchema = new Schema<IProjectTech>(
  {
    stack: { type: [String], default: [] },
    hostingProvider: { type: String, default: '' },
    hostingPlan: { type: String, default: '' },
    domain: { type: String, default: '' },
    hostingRenewal: { type: Date },
    domainRenewal: { type: Date },
  },
  { _id: false },
);

const projectSchema = new Schema<IProject>(
  {
    name: { type: String, required: true, trim: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    quotationId: { type: Schema.Types.ObjectId, ref: 'Quotation' },
    status: {
      type: String,
      enum: ['planning', 'design', 'development', 'review', 'live', 'on_hold', 'completed'],
      default: 'planning',
      index: true,
    },
    startDate: { type: Date },
    dueDate: { type: Date },
    assignedTo: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    budget: { type: Number, default: 0 },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    milestones: { type: [milestoneSchema], default: [] },
    tasks: { type: [projectTaskSchema], default: [] },
    links: { type: [projectLinkSchema], default: [] },
    tech: { type: projectTechSchema, default: () => ({ stack: [] }) },
    notes: { type: String, default: '' },
    deletedAt: { type: Date, default: null, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  {
    timestamps: true,
  },
);

projectSchema.index({ clientId: 1, deletedAt: 1 });
projectSchema.index({ status: 1, deletedAt: 1 });
projectSchema.index({ createdAt: -1 });

configureModelTransform(projectSchema);

export const Project = model<IProject>('Project', projectSchema);
