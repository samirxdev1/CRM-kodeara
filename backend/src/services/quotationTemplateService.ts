import { QuotationTemplate, IQuotationTemplate } from '../models/QuotationTemplate';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { logActivity } from './activityService';

export async function listQuotationTemplates(): Promise<IQuotationTemplate[]> {
  return QuotationTemplate.find().sort({ createdAt: -1 });
}

export async function getQuotationTemplateById(id: string): Promise<IQuotationTemplate> {
  const template = await QuotationTemplate.findById(id);
  if (!template) {
    throw AppError.notFound('Quotation template not found');
  }
  return template;
}

export async function createQuotationTemplate(
  data: Partial<IQuotationTemplate>,
  currentUser: IUser,
): Promise<IQuotationTemplate> {
  const template = await QuotationTemplate.create({
    ...data,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'quotationTemplate',
    entityId: template.id,
    summary: `Created quotation template '${template.title}'`,
  });

  return template;
}

export async function updateQuotationTemplate(
  id: string,
  data: Partial<IQuotationTemplate>,
  currentUser: IUser,
): Promise<IQuotationTemplate> {
  const template = await QuotationTemplate.findById(id);
  if (!template) {
    throw AppError.notFound('Quotation template not found');
  }

  Object.assign(template, data);
  template.updatedBy = currentUser._id;
  await template.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'quotationTemplate',
    entityId: template.id,
    summary: `Updated quotation template '${template.title}'`,
  });

  return template;
}

export async function deleteQuotationTemplate(id: string, currentUser: IUser): Promise<void> {
  const template = await QuotationTemplate.findByIdAndDelete(id);
  if (!template) {
    throw AppError.notFound('Quotation template not found');
  }

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'quotationTemplate',
    entityId: id,
    summary: `Deleted quotation template '${template.title}'`,
  });
}

// Seed the 2 required quotation templates if absent
export async function seedQuotationTemplates(): Promise<void> {
  const count = await QuotationTemplate.countDocuments();
  if (count > 0) return;

  const templates: Partial<IQuotationTemplate>[] = [
    {
      title: 'Website + Node.js Hosting (Hostinger)',
      description:
        'Custom full-stack web application with dedicated Node.js VPS hosting on Hostinger.',
      whatYouGet: [
        'Custom responsive web application built with React/Next.js and Node.js',
        'Modern, mobile-first UI/UX design',
        'SEO optimization and basic analytics setup',
        'Hostinger VPS configured with SSL, PM2 process management, and firewall',
        'Automated database backups',
      ],
      glossary: [
        {
          term: 'Responsive Design',
          text: 'Layout that adapts seamlessly to phones, tablets, and desktops.',
        },
        {
          term: 'SSL Certificate',
          text: 'Ensures encrypted HTTPS connection for secure visitor browsing.',
        },
        {
          term: 'VPS',
          text: 'Virtual Private Server providing dedicated resources and performance.',
        },
      ],
      serviceLines: [
        {
          title: 'Design & Architecture',
          description: 'UI/UX wireframing, component system, and database schema design',
          amount: 2500000, // ₹25,000
        },
        {
          title: 'Full-Stack Development',
          description:
            'Frontend implementation, backend REST API, database integration, and testing',
          amount: 5000000, // ₹50,000
        },
        {
          title: 'Deployment & CI/CD Setup',
          description:
            'Server provisioning, environment setup, domain linkage, and SSL installation',
          amount: 1500000, // ₹15,000
        },
      ],
      hostingBlock: {
        providerName: 'Hostinger',
        periodLabel: '1 Year',
        lines: [
          {
            title: 'KVM 2 VPS Plan',
            description: '2 vCPU, 8 GB RAM, 100 GB NVMe Disk Space, 2 TB Bandwidth',
            regularPrice: 1200000,
            price: 960000, // ₹9,600
          },
          {
            title: '.com Domain Registration',
            description: '1 year domain registration with privacy protection',
            regularPrice: 120000,
            price: 99900, // ₹999
          },
        ],
        taxesLabel: 'GST (18%)',
        taxes: 190782,
        regularTotal: 1320000,
        total: 1250682,
      },
      paymentSchedule: [
        {
          label: 'Advance Payment',
          percent: 50,
          amount: 4500000,
          when: 'On project initiation / contract signing',
        },
        {
          label: 'Final Milestone',
          percent: 50,
          amount: 4500000,
          when: 'Upon completion and prior to final deployment',
        },
      ],
      timeline: [
        {
          phase: 'Discovery & Design',
          activities: 'Requirements gathering, wireframes, style guide',
          duration: '1-2 weeks',
        },
        {
          phase: 'Development',
          activities: 'Frontend & backend development, API integration',
          duration: '3-4 weeks',
        },
        {
          phase: 'Review & Deployment',
          activities: 'Client QA, bug fixing, server setup, DNS switch',
          duration: '1 week',
        },
      ],
      terms: [
        {
          heading: 'Payment Terms',
          text: '50% advance before kickoff, 50% upon project completion prior to handoff.',
        },
        {
          heading: 'Validity',
          text: 'Quotation remains valid for 14 calendar days from issue date.',
        },
        {
          heading: 'Revisions',
          text: 'Includes up to 2 rounds of design and content revisions within scope.',
        },
        {
          heading: 'Warranty & Support',
          text: 'Includes 30 days of complimentary bug-fixing support after launch.',
        },
      ],
      footnotes: ['Third-party API charges and domain renewals after year 1 billed separately.'],
    },
    {
      title: 'Website + Vercel Hosting (Free)',
      description:
        'Fast, serverless static/JAMstack web application hosted on Vercel free tier with zero ongoing hosting fees.',
      whatYouGet: [
        'High-performance website built with Next.js or Astro',
        'Global edge CDN delivery for near-instant page loads',
        'Automatic SSL certificate renewal',
        'Mobile-friendly responsive design',
        'Contact form integration',
      ],
      glossary: [
        {
          term: 'Edge CDN',
          text: 'Global network serving content from the closest geographic server.',
        },
        {
          term: 'JAMstack',
          text: 'Architecture that decouples frontend presentation from backend logic.',
        },
      ],
      serviceLines: [
        {
          title: 'Design & Prototyping',
          description: 'Custom UI/UX design crafted in Figma',
          amount: 2000000, // ₹20,000
        },
        {
          title: 'Website Development',
          description:
            'Component architecture, responsive styling, interactive elements, and SEO optimization',
          amount: 3500000, // ₹35,000
        },
      ],
      paymentSchedule: [
        { label: 'Advance', percent: 50, amount: 2750000, when: 'On project initiation' },
        {
          label: 'Delivery',
          percent: 50,
          amount: 2750000,
          when: 'Upon final approval before domain linkage',
        },
      ],
      timeline: [
        {
          phase: 'Design Phase',
          activities: 'Design concepts, client feedback, signoff',
          duration: '1 week',
        },
        {
          phase: 'Build Phase',
          activities: 'Coding, content population, mobile responsiveness testing',
          duration: '2 weeks',
        },
        {
          phase: 'Launch Phase',
          activities: 'Domain configuration, production deployment',
          duration: '2-3 days',
        },
      ],
      terms: [
        {
          heading: 'Payment Split',
          text: '50% advance upon project confirmation, 50% upon project completion.',
        },
        {
          heading: 'Hosting',
          text: 'Hosted on Vercel Hobby tier. No recurring hosting fees for standard traffic.',
        },
        { heading: 'Support', text: 'Includes 30 days post-launch warranty for bug fixes.' },
      ],
      footnotes: ['Domain registration fee not included if domain is already owned by client.'],
    },
  ];

  await QuotationTemplate.create(templates);
}
