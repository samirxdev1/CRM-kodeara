import { Types } from 'mongoose';
import { Task, ITask } from '../models/Task';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { logActivity } from './activityService';

export interface ListTasksQuery {
  page?: number;
  limit?: number;
  view?: 'today' | 'upcoming' | 'overdue';
  assigneeId?: string;
  projectId?: string;
  clientId?: string;
  status?: string;
  sort?: string;
}

export async function listTasks(query: ListTasksQuery): Promise<{
  tasks: ITask[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {};

  if (query.assigneeId && Types.ObjectId.isValid(query.assigneeId)) {
    filter.assigneeId = new Types.ObjectId(query.assigneeId);
  }
  if (query.projectId && Types.ObjectId.isValid(query.projectId)) {
    filter.projectId = new Types.ObjectId(query.projectId);
  }
  if (query.clientId && Types.ObjectId.isValid(query.clientId)) {
    filter.clientId = new Types.ObjectId(query.clientId);
  }
  if (query.status) {
    filter.status = query.status;
  }

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (query.view === 'today') {
    filter.dueDate = { $gte: startOfDay, $lte: endOfDay };
  } else if (query.view === 'upcoming') {
    filter.dueDate = { $gt: endOfDay };
    filter.status = { $ne: 'done' };
  } else if (query.view === 'overdue') {
    filter.dueDate = { $lt: startOfDay };
    filter.status = { $ne: 'done' };
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { dueDate: 1 };

  const [tasks, total] = await Promise.all([
    Task.find(filter)
      .populate('assigneeId', 'name email')
      .populate('projectId', 'name')
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .lean(),
    Task.countDocuments(filter),
  ]);

  return {
    tasks: tasks as unknown as ITask[],
    meta: { page, limit, total },
  };
}

export async function getTaskById(id: string): Promise<ITask> {
  const task = await Task.findById(id);
  if (!task) {
    throw AppError.notFound('Task not found');
  }
  return task;
}

export async function createTask(data: Partial<ITask>, currentUser: IUser): Promise<ITask> {
  const task = await Task.create({
    ...data,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'task',
    entityId: task.id,
    summary: `Created task '${task.title}'`,
  });

  return task;
}

export async function updateTask(
  id: string,
  data: Partial<ITask>,
  currentUser: IUser,
): Promise<ITask> {
  const task = await Task.findById(id);
  if (!task) {
    throw AppError.notFound('Task not found');
  }

  Object.assign(task, data);
  task.updatedBy = currentUser._id;
  await task.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'task',
    entityId: task.id,
    summary: `Updated task '${task.title}'`,
  });

  return task;
}

export async function deleteTask(id: string, currentUser: IUser): Promise<void> {
  const task = await Task.findByIdAndDelete(id);
  if (!task) {
    throw AppError.notFound('Task not found');
  }

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'task',
    entityId: id,
    summary: `Deleted task '${task.title}'`,
  });
}
