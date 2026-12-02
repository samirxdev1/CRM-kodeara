import { Client, IClient } from '../models/Client';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { logActivity } from './activityService';

export interface ListClientsQuery {
  page?: number;
  limit?: number;
  sort?: string;
  q?: string;
}

export async function listClients(query: ListClientsQuery): Promise<{
  clients: IClient[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { deletedAt: null };

  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { contactPerson: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
      { phone: { $regex: escaped, $options: 'i' } },
      { city: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { createdAt: -1 };

  const [clients, total] = await Promise.all([
    Client.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Client.countDocuments(filter),
  ]);

  return {
    clients: clients as unknown as IClient[],
    meta: { page, limit, total },
  };
}

export async function getClientById(id: string): Promise<IClient> {
  const client = await Client.findOne({ _id: id, deletedAt: null });
  if (!client) {
    throw AppError.notFound('Client not found');
  }
  return client;
}

export async function createClient(data: Partial<IClient>, currentUser: IUser): Promise<IClient> {
  const client = await Client.create({
    ...data,
    deletedAt: null,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'client',
    entityId: client.id,
    summary: `Created client ${client.name}`,
  });

  return client;
}

export async function updateClient(
  id: string,
  data: Partial<IClient>,
  currentUser: IUser,
): Promise<IClient> {
  const client = await Client.findOne({ _id: id, deletedAt: null });
  if (!client) {
    throw AppError.notFound('Client not found');
  }

  Object.assign(client, data);
  client.updatedBy = currentUser._id;
  await client.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'client',
    entityId: client.id,
    summary: `Updated client ${client.name}`,
  });

  return client;
}

export async function deleteClient(id: string, currentUser: IUser): Promise<void> {
  const client = await Client.findOne({ _id: id, deletedAt: null });
  if (!client) {
    throw AppError.notFound('Client not found');
  }

  // Soft delete
  client.deletedAt = new Date();
  client.updatedBy = currentUser._id;
  await client.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'client',
    entityId: client.id,
    summary: `Deleted client ${client.name}`,
  });
}

export async function importClients(
  rows: Array<{
    name: string;
    contactPerson?: string;
    email?: string;
    phone?: string;
    city?: string;
    address?: string;
    gstin?: string;
    notes?: string;
  }>,
  currentUser: IUser,
): Promise<{ createdCount: number; skippedCount: number }> {
  let createdCount = 0;
  let skippedCount = 0;

  for (const row of rows) {
    if (!row.name || !row.name.trim()) {
      skippedCount++;
      continue;
    }

    // Check duplicate by name or email
    const existing = await Client.findOne({
      $or: [
        { name: row.name.trim() },
        ...(row.email ? [{ email: row.email.trim().toLowerCase() }] : []),
      ],
      deletedAt: null,
    });

    if (existing) {
      skippedCount++;
      continue;
    }

    await Client.create({
      ...row,
      name: row.name.trim(),
      deletedAt: null,
      createdBy: currentUser._id,
      updatedBy: currentUser._id,
    });
    createdCount++;
  }

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'import',
    entity: 'client',
    summary: `Imported clients: ${createdCount} created, ${skippedCount} skipped`,
  });

  return { createdCount, skippedCount };
}
