import { Types } from 'mongoose';
import { Payment, IPayment, PaymentMode } from '../models/Payment';

export interface ListPaymentsQuery {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  mode?: PaymentMode;
  clientId?: string;
  sort?: string;
}

export async function listPayments(query: ListPaymentsQuery): Promise<{
  payments: IPayment[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.mode) {
    filter.mode = query.mode;
  }
  if (query.clientId && Types.ObjectId.isValid(query.clientId)) {
    filter.clientId = new Types.ObjectId(query.clientId);
  }
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) {
      (filter.date as Record<string, unknown>).$gte = new Date(query.from);
    }
    if (query.to) {
      (filter.date as Record<string, unknown>).$lte = new Date(query.to);
    }
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { date: -1 };

  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('invoiceId', 'number total')
      .populate('clientId', 'name')
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  return {
    payments: payments as unknown as IPayment[],
    meta: { page, limit, total },
  };
}
