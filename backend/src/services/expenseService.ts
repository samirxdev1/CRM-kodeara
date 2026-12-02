import { Types } from 'mongoose';
import { Expense, IExpense } from '../models/Expense';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { logActivity } from './activityService';

export interface ListExpensesQuery {
  page?: number;
  limit?: number;
  category?: string;
  projectId?: string;
  from?: string;
  to?: string;
  sort?: string;
  q?: string;
}

export async function listExpenses(query: ListExpensesQuery): Promise<{
  expenses: IExpense[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.category) {
    filter.category = query.category;
  }
  if (query.projectId && Types.ObjectId.isValid(query.projectId)) {
    filter.projectId = new Types.ObjectId(query.projectId);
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

  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { title: { $regex: escaped, $options: 'i' } },
      { category: { $regex: escaped, $options: 'i' } },
      { notes: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { date: -1 };

  const [expenses, total] = await Promise.all([
    Expense.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Expense.countDocuments(filter),
  ]);

  return {
    expenses: expenses as unknown as IExpense[],
    meta: { page, limit, total },
  };
}

export async function getExpenseById(id: string): Promise<IExpense> {
  const expense = await Expense.findById(id);
  if (!expense) {
    throw AppError.notFound('Expense not found');
  }
  return expense;
}

export async function createExpense(
  data: Partial<IExpense>,
  currentUser: IUser,
): Promise<IExpense> {
  const expense = await Expense.create({
    ...data,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'expense',
    entityId: expense.id,
    summary: `Logged expense '${expense.title}' for ₹${expense.amount / 100}`,
  });

  return expense;
}

export async function updateExpense(
  id: string,
  data: Partial<IExpense>,
  currentUser: IUser,
): Promise<IExpense> {
  const expense = await Expense.findById(id);
  if (!expense) {
    throw AppError.notFound('Expense not found');
  }

  Object.assign(expense, data);
  expense.updatedBy = currentUser._id;
  await expense.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'expense',
    entityId: expense.id,
    summary: `Updated expense '${expense.title}'`,
  });

  return expense;
}

export async function deleteExpense(id: string, currentUser: IUser): Promise<void> {
  const expense = await Expense.findByIdAndDelete(id);
  if (!expense) {
    throw AppError.notFound('Expense not found');
  }

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'expense',
    entityId: id,
    summary: `Deleted expense '${expense.title}'`,
  });
}
