import { z } from 'zod';

// MongoDB ObjectId validation regex
export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

// Generic pagination query
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional(),
  q: z.string().optional(),
  clientId: objectIdSchema.optional(),
  from: z
    .string()
    .datetime({ offset: true })
    .optional()
    .or(
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    ),
  to: z
    .string()
    .datetime({ offset: true })
    .optional()
    .or(
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/)
        .optional(),
    ),
  status: z.string().optional(),
});

// Non-negative integer paise schema
export const paiseSchema = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

// Auth schemas
export const setupSchema = z
  .object({
    email: z.string().email().trim().toLowerCase(),
    password: z.string().min(8, 'Password must be at least 8 characters long'),
    name: z.string().min(1, 'Name is required').trim(),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().email().trim().toLowerCase(),
    password: z.string().min(1, 'Password is required'),
  })
  .strict();

export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(8, 'New password must be at least 8 characters long'),
  })
  .strict();

// User schemas
export const createUserSchema = z
  .object({
    email: z.string().email().trim().toLowerCase(),
    name: z.string().min(1, 'Name is required').trim(),
    role: z.enum(['founder', 'cofounder', 'admin', 'manager', 'member', 'viewer']),
    password: z.string().min(8).optional(),
  })
  .strict();

export const updateUserSchema = z
  .object({
    name: z.string().min(1).trim().optional(),
    role: z.enum(['founder', 'cofounder', 'admin', 'manager', 'member', 'viewer']).optional(),
    status: z.enum(['active', 'disabled']).optional(),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(8).optional(),
  })
  .strict();

// Settings schemas
export const updateSettingsSchema = z
  .object({
    company: z
      .object({
        name: z.string().min(1).trim().optional(),
        tagline: z.string().optional(),
        logoDataUrl: z
          .string()
          .refine(
            (data) => !data || Buffer.byteLength(data, 'utf8') <= 300 * 1024,
            'Logo must be less than 300 KB',
          )
          .optional(),
        address: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().email().optional(),
        instagram: z.string().optional(),
        website: z.string().url().optional().or(z.literal('')),
      })
      .strict()
      .optional(),
    defaults: z
      .object({
        currency: z.string().optional(),
        validDays: z.number().int().min(1).optional(),
        paymentSplit: z.string().optional(),
        revisionRounds: z.number().int().min(0).optional(),
        supportDays: z.number().int().min(0).optional(),
        gstEnabled: z.boolean().optional(),
        gstRate: z.number().min(0).max(100).optional(),
        defaultTerms: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    numbering: z
      .object({
        quotationFormat: z.string().optional(),
        invoiceFormat: z.string().optional(),
        receiptFormat: z.string().optional(),
      })
      .strict()
      .optional(),
    paymentDetails: z
      .object({
        upiId: z.string().optional(),
        bankName: z.string().optional(),
        accountName: z.string().optional(),
        accountNumber: z.string().optional(),
        ifsc: z.string().optional(),
        upiQrDataUrl: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const createApiKeySchema = z
  .object({
    name: z.string().min(1, 'API key name is required').trim(),
  })
  .strict();

// Client schemas
export const createClientSchema = z
  .object({
    name: z.string().min(1, 'Client name is required').trim(),
    contactPerson: z.string().default('').optional(),
    email: z.string().email().optional().or(z.literal('')),
    phone: z.string().default('').optional(),
    city: z.string().default('').optional(),
    address: z.string().default('').optional(),
    gstin: z.string().default('').optional(),
    notes: z.string().default('').optional(),
  })
  .strict();

export const updateClientSchema = createClientSchema.partial();

export const importClientsSchema = z
  .object({
    rows: z.array(
      z.object({
        name: z.string().min(1, 'Client name is required').trim(),
        contactPerson: z.string().optional(),
        email: z.string().email().optional().or(z.literal('')),
        phone: z.string().optional(),
        city: z.string().optional(),
        address: z.string().optional(),
        gstin: z.string().optional(),
        notes: z.string().optional(),
      }),
    ),
  })
  .strict();

// Lead schemas
export const createLeadSchema = z
  .object({
    title: z.string().min(1, 'Title is required').trim(),
    name: z.string().min(1, 'Name is required').trim(),
    email: z.string().email().optional().or(z.literal('')),
    phone: z.string().default('').optional(),
    company: z.string().default('').optional(),
    source: z.string().default('direct').optional(),
    stage: z
      .enum(['new', 'meeting', 'quotation_sent', 'negotiation', 'won', 'lost'])
      .default('new')
      .optional(),
    value: paiseSchema.default(0).optional(),
    assignedTo: objectIdSchema.optional(),
    notes: z.string().default('').optional(),
  })
  .strict();

export const updateLeadSchema = createLeadSchema.partial();

export const updateLeadStageSchema = z
  .object({
    stage: z.enum(['new', 'meeting', 'quotation_sent', 'negotiation', 'won', 'lost']),
    lostReason: z.string().optional(),
  })
  .strict();

export const addLeadActivitySchema = z
  .object({
    type: z.enum(['call', 'meeting', 'note', 'whatsapp', 'email']),
    summary: z.string().min(1, 'Summary is required').trim(),
    details: z.string().default('').optional(),
  })
  .strict();

export const publicLeadSchema = z
  .object({
    name: z.string().min(1, 'Name is required').trim(),
    email: z.string().email().optional().or(z.literal('')),
    phone: z.string().default('').optional(),
    company: z.string().default('').optional(),
    title: z.string().default('').optional(),
    message: z.string().default('').optional(),
    website_url: z.string().optional(), // Honeypot field
  })
  .strict();

// Quotation Template schemas
const glossaryItemSchema = z
  .object({
    term: z.string().min(1),
    text: z.string().min(1),
  })
  .strict();

const serviceLineSchema = z
  .object({
    title: z.string().min(1),
    description: z.string().default(''),
    amount: paiseSchema,
  })
  .strict();

const hostingLineSchema = z
  .object({
    title: z.string().min(1),
    description: z.string().default(''),
    regularPrice: paiseSchema.optional(),
    price: paiseSchema,
  })
  .strict();

const hostingBlockSchema = z
  .object({
    providerName: z.string().default(''),
    periodLabel: z.string().default(''),
    lines: z.array(hostingLineSchema).default([]),
    taxesLabel: z.string().optional(),
    taxes: paiseSchema.optional(),
    regularTotal: paiseSchema.optional(),
    total: paiseSchema.default(0),
  })
  .strict();

const paymentScheduleItemSchema = z
  .object({
    label: z.string().min(1),
    percent: z.number().min(0).max(100),
    amount: paiseSchema,
    when: z.string().min(1),
  })
  .strict();

const timelineItemSchema = z
  .object({
    phase: z.string().min(1),
    activities: z.string().min(1),
    duration: z.string().min(1),
  })
  .strict();

const termItemSchema = z
  .object({
    heading: z.string().min(1),
    text: z.string().min(1),
  })
  .strict();

export const createQuotationTemplateSchema = z
  .object({
    title: z.string().min(1, 'Template title is required').trim(),
    description: z.string().default('').optional(),
    whatYouGet: z.array(z.string()).default([]),
    glossary: z.array(glossaryItemSchema).default([]),
    serviceLines: z.array(serviceLineSchema).min(1, 'At least one service line is required'),
    hostingBlock: hostingBlockSchema.optional(),
    paymentSchedule: z.array(paymentScheduleItemSchema).default([]),
    timeline: z.array(timelineItemSchema).default([]),
    terms: z.array(termItemSchema).default([]),
    footnotes: z.array(z.string()).default([]),
  })
  .strict();

export const updateQuotationTemplateSchema = createQuotationTemplateSchema.partial();

// Quotation schemas
export const createQuotationSchema = z
  .object({
    clientId: objectIdSchema,
    templateId: objectIdSchema.optional(),
    title: z.string().min(1, 'Quotation title is required').trim(),
    subtitle: z.string().default('').optional(),
    issueDate: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    validDays: z.number().int().min(1).default(14).optional(),
    projectTitle: z.string().default('').optional(),
    websiteTypes: z.array(z.string()).default([]).optional(),
    meetingNotes: z.string().default('').optional(),
    whatYouGet: z.array(z.string()).default([]).optional(),
    glossary: z.array(glossaryItemSchema).default([]).optional(),
    serviceLines: z.array(serviceLineSchema).min(1, 'At least one service line is required'),
    discount: paiseSchema.default(0).optional(),
    gstEnabled: z.boolean().default(false).optional(),
    gstRate: z.number().min(0).max(100).default(18).optional(),
    hostingBlock: hostingBlockSchema.optional(),
    paymentSchedule: z.array(paymentScheduleItemSchema).default([]).optional(),
    timeline: z.array(timelineItemSchema).default([]).optional(),
    terms: z.array(termItemSchema).default([]).optional(),
    footnotes: z.array(z.string()).default([]).optional(),
  })
  .strict();

export const updateQuotationSchema = createQuotationSchema.partial();

export const updateQuotationStatusSchema = z
  .object({
    status: z.enum(['draft', 'sent', 'viewed', 'accepted', 'rejected', 'expired']),
    reason: z.string().optional(),
  })
  .strict();

// Project schemas
export const milestoneSchema = z
  .object({
    id: z.string().optional(),
    title: z.string().min(1, 'Milestone title is required'),
    amount: paiseSchema,
    dueDate: z
      .string()
      .datetime({ offset: true })
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    status: z.enum(['pending', 'in_progress', 'completed', 'invoiced']).default('pending'),
    invoiceId: objectIdSchema.optional(),
  })
  .strict();

export const projectTaskItemSchema = z
  .object({
    id: z.string().optional(),
    title: z.string().min(1, 'Task title is required'),
    status: z.enum(['todo', 'in_progress', 'review', 'done']).default('todo'),
    assigneeId: objectIdSchema.optional(),
    dueDate: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  })
  .strict();

export const createProjectSchema = z
  .object({
    name: z.string().min(1, 'Project name is required').trim(),
    clientId: objectIdSchema,
    quotationId: objectIdSchema.optional(),
    status: z
      .enum(['planning', 'design', 'development', 'review', 'live', 'on_hold', 'completed'])
      .default('planning')
      .optional(),
    startDate: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    dueDate: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    assignedTo: z.array(objectIdSchema).default([]).optional(),
    budget: paiseSchema.default(0).optional(),
    progress: z.number().int().min(0).max(100).default(0).optional(),
    milestones: z.array(milestoneSchema).default([]).optional(),
    tasks: z.array(projectTaskItemSchema).default([]).optional(),
    links: z
      .array(
        z.object({
          label: z.string().min(1),
          url: z.string().url(),
        }),
      )
      .default([])
      .optional(),
    tech: z
      .object({
        stack: z.array(z.string()).default([]),
        hostingProvider: z.string().default('').optional(),
        hostingPlan: z.string().default('').optional(),
        domain: z.string().default('').optional(),
        hostingRenewal: z
          .string()
          .datetime({ offset: true })
          .optional()
          .or(
            z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
          ),
        domainRenewal: z
          .string()
          .datetime({ offset: true })
          .optional()
          .or(
            z
              .string()
              .regex(/^\d{4}-\d{2}-\d{2}$/)
              .optional(),
          ),
      })
      .strict()
      .default({ stack: [] })
      .optional(),
    notes: z.string().default('').optional(),
  })
  .strict();

export const updateProjectSchema = createProjectSchema.partial();

// Invoice schemas
const invoiceItemInputSchema = z
  .object({
    title: z.string().min(1, 'Item title is required'),
    description: z.string().default('').optional(),
    qty: z.number().int().min(1).default(1),
    rate: paiseSchema,
  })
  .strict();

export const createInvoiceSchema = z
  .object({
    clientId: objectIdSchema,
    projectId: objectIdSchema.optional(),
    quotationId: objectIdSchema.optional(),
    milestoneId: z.string().optional(),
    issueDate: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    dueDate: z
      .string()
      .datetime({ offset: true })
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    items: z.array(invoiceItemInputSchema).min(1, 'At least one line item is required'),
    discount: paiseSchema.default(0).optional(),
    gstEnabled: z.boolean().default(false).optional(),
    gstRate: z.number().min(0).max(100).default(18).optional(),
    notes: z.string().default('').optional(),
  })
  .strict();

export const updateInvoiceSchema = createInvoiceSchema.partial();

export const updateInvoiceStatusSchema = z
  .object({
    status: z.enum(['draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled']),
  })
  .strict();

export const addPaymentSchema = z
  .object({
    amount: paiseSchema.refine((val) => val > 0, 'Payment amount must be greater than 0'),
    date: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    mode: z.enum(['upi', 'bank', 'cash', 'cheque', 'other']),
    reference: z.string().default('').optional(),
    notes: z.string().default('').optional(),
  })
  .strict();

// Expense schemas
export const createExpenseSchema = z
  .object({
    title: z.string().min(1, 'Title is required').trim(),
    amount: paiseSchema.refine((val) => val > 0, 'Expense amount must be greater than 0'),
    category: z.string().min(1, 'Category is required').trim(),
    date: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    projectId: objectIdSchema.optional(),
    paymentMode: z.string().default('upi').optional(),
    receiptUrl: z.string().default('').optional(),
    notes: z.string().default('').optional(),
  })
  .strict();

export const updateExpenseSchema = createExpenseSchema.partial();

// Renewal schemas
export const createRenewalSchema = z
  .object({
    title: z.string().min(1, 'Title is required').trim(),
    type: z.enum(['hosting', 'domain', 'ssl', 'subscription', 'other']),
    clientId: objectIdSchema,
    projectId: objectIdSchema.optional(),
    provider: z.string().default('').optional(),
    renewalDate: z
      .string()
      .datetime({ offset: true })
      .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    cost: paiseSchema.default(0).optional(),
    priceToClient: paiseSchema.default(0).optional(),
    status: z.enum(['active', 'pending', 'renewed', 'cancelled']).default('active').optional(),
    autoRenew: z.boolean().default(false).optional(),
    notes: z.string().default('').optional(),
  })
  .strict();

export const updateRenewalSchema = createRenewalSchema.partial();

// Task schemas
export const createTaskSchema = z
  .object({
    title: z.string().min(1, 'Task title is required').trim(),
    description: z.string().default('').optional(),
    status: z.enum(['todo', 'in_progress', 'review', 'done']).default('todo').optional(),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium').optional(),
    dueDate: z
      .string()
      .datetime({ offset: true })
      .optional()
      .or(
        z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      ),
    assigneeId: objectIdSchema.optional(),
    projectId: objectIdSchema.optional(),
    clientId: objectIdSchema.optional(),
  })
  .strict();

export const updateTaskSchema = createTaskSchema.partial();
