import { Client } from '../models/Client';
import { Quotation } from '../models/Quotation';
import { Invoice } from '../models/Invoice';
import { Project } from '../models/Project';
import { escapeRegex } from '../utils/sanitize';

export interface SearchResults {
  clients: Array<{ id: string; name: string; contactPerson?: string; email?: string }>;
  quotations: Array<{
    id: string;
    number: string;
    title: string;
    clientName: string;
    status: string;
  }>;
  invoices: Array<{
    id: string;
    number: string;
    total: number;
    clientName: string;
    status: string;
  }>;
  projects: Array<{ id: string; name: string; status: string }>;
}

export async function searchAll(rawQuery: string): Promise<SearchResults> {
  const query = rawQuery.trim();
  if (!query) {
    return { clients: [], quotations: [], invoices: [], projects: [] };
  }

  const escaped = escapeRegex(query);
  const regex = { $regex: escaped, $options: 'i' };

  const [clients, quotations, invoices, projects] = await Promise.all([
    Client.find({
      deletedAt: null,
      $or: [{ name: regex }, { contactPerson: regex }, { email: regex }, { phone: regex }],
    })
      .limit(10)
      .lean(),

    Quotation.find({
      deletedAt: null,
      $or: [{ number: regex }, { title: regex }, { 'clientSnapshot.name': regex }],
    })
      .limit(10)
      .lean(),

    Invoice.find({
      deletedAt: null,
      $or: [{ number: regex }, { 'clientSnapshot.name': regex }],
    })
      .limit(10)
      .lean(),

    Project.find({
      deletedAt: null,
      $or: [{ name: regex }, { notes: regex }],
    })
      .limit(10)
      .lean(),
  ]);

  return {
    clients: clients.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      contactPerson: c.contactPerson,
      email: c.email,
    })),
    quotations: quotations.map((q) => ({
      id: q._id.toString(),
      number: q.number,
      title: q.title,
      clientName: q.clientSnapshot?.name || '',
      status: q.status,
    })),
    invoices: invoices.map((inv) => ({
      id: inv._id.toString(),
      number: inv.number,
      total: inv.total,
      clientName: inv.clientSnapshot?.name || '',
      status: inv.status,
    })),
    projects: projects.map((p) => ({
      id: p._id.toString(),
      name: p.name,
      status: p.status,
    })),
  };
}
