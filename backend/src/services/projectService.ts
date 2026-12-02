import { randomUUID } from 'crypto';
import { Types } from 'mongoose';
import { Project, IProject, IMilestone, IProjectTask } from '../models/Project';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { logActivity } from './activityService';

export interface ListProjectsQuery {
  page?: number;
  limit?: number;
  status?: string;
  clientId?: string;
  sort?: string;
  q?: string;
}

export async function listProjects(query: ListProjectsQuery): Promise<{
  projects: IProject[];
  meta: { page: number; limit: number; total: number };
}> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { deletedAt: null };

  if (query.status) {
    filter.status = query.status;
  }
  if (query.clientId && Types.ObjectId.isValid(query.clientId)) {
    filter.clientId = new Types.ObjectId(query.clientId);
  }

  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { notes: { $regex: escaped, $options: 'i' } },
    ];
  }

  const sortOption: Record<string, 1 | -1> = query.sort
    ? { [query.sort.replace(/^-/, '')]: query.sort.startsWith('-') ? -1 : 1 }
    : { createdAt: -1 };

  const [projects, total] = await Promise.all([
    Project.find(filter).sort(sortOption).skip(skip).limit(limit).lean(),
    Project.countDocuments(filter),
  ]);

  return {
    projects: projects as unknown as IProject[],
    meta: { page, limit, total },
  };
}

export async function getProjectById(id: string): Promise<IProject> {
  const project = await Project.findOne({ _id: id, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }
  return project;
}

export async function createProject(
  data: Partial<IProject> & { clientId: string },
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.create({
    ...data,
    deletedAt: null,
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'project',
    entityId: project.id,
    summary: `Created project ${project.name}`,
  });

  return project;
}

export async function updateProject(
  id: string,
  data: Partial<IProject>,
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.findOne({ _id: id, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  Object.assign(project, data);
  project.updatedBy = currentUser._id;
  await project.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'project',
    entityId: project.id,
    summary: `Updated project ${project.name}`,
  });

  return project;
}

export async function deleteProject(id: string, currentUser: IUser): Promise<void> {
  const project = await Project.findOne({ _id: id, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  project.deletedAt = new Date();
  project.updatedBy = currentUser._id;
  await project.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'project',
    entityId: id,
    summary: `Deleted project ${project.name}`,
  });
}

// Milestone subdocument operations
export async function addProjectMilestone(
  projectId: string,
  milestoneData: Partial<IMilestone>,
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  const newMilestone: IMilestone = {
    id: milestoneData.id || `milestone-${randomUUID().substring(0, 8)}`,
    title: milestoneData.title || 'Milestone',
    amount: milestoneData.amount || 0,
    dueDate: milestoneData.dueDate ? new Date(milestoneData.dueDate) : new Date(),
    status: milestoneData.status || 'pending',
    invoiceId: milestoneData.invoiceId,
  };

  project.milestones.push(newMilestone);
  project.updatedBy = currentUser._id;
  await project.save();

  return project;
}

export async function updateProjectMilestone(
  projectId: string,
  milestoneId: string,
  milestoneData: Partial<IMilestone>,
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  const milestone = project.milestones.find((m) => m.id === milestoneId);
  if (!milestone) {
    throw AppError.notFound('Milestone not found in project');
  }

  Object.assign(milestone, milestoneData);
  project.updatedBy = currentUser._id;
  await project.save();

  return project;
}

export async function deleteProjectMilestone(
  projectId: string,
  milestoneId: string,
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  project.milestones = project.milestones.filter((m) => m.id !== milestoneId);
  project.updatedBy = currentUser._id;
  await project.save();

  return project;
}

// Project Task subdocument operations
export async function addProjectTask(
  projectId: string,
  taskData: Partial<IProjectTask>,
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  const newTask: IProjectTask = {
    id: taskData.id || `task-${randomUUID().substring(0, 8)}`,
    title: taskData.title || 'Task',
    status: taskData.status || 'todo',
    assigneeId: taskData.assigneeId,
    dueDate: taskData.dueDate ? new Date(taskData.dueDate) : undefined,
    priority: taskData.priority || 'medium',
  };

  project.tasks.push(newTask);
  project.updatedBy = currentUser._id;
  await project.save();

  return project;
}

export async function updateProjectTask(
  projectId: string,
  taskId: string,
  taskData: Partial<IProjectTask>,
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  const task = project.tasks.find((t) => t.id === taskId);
  if (!task) {
    throw AppError.notFound('Task not found in project');
  }

  Object.assign(task, taskData);
  project.updatedBy = currentUser._id;
  await project.save();

  return project;
}

export async function deleteProjectTask(
  projectId: string,
  taskId: string,
  currentUser: IUser,
): Promise<IProject> {
  const project = await Project.findOne({ _id: projectId, deletedAt: null });
  if (!project) {
    throw AppError.notFound('Project not found');
  }

  project.tasks = project.tasks.filter((t) => t.id !== taskId);
  project.updatedBy = currentUser._id;
  await project.save();

  return project;
}
