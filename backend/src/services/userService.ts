import { randomBytes } from 'crypto';
import { User, IUser } from '../models/User';
import { AppError } from '../errors';
import { hashPassword } from '../utils/crypto';
import { UserRole } from '../utils/permissions';
import { logActivity } from './activityService';

export async function listUsers(): Promise<IUser[]> {
  return User.find().sort({ createdAt: -1 });
}

export async function createUser(
  data: {
    email: string;
    name: string;
    role: UserRole;
    password?: string;
  },
  creator: IUser,
): Promise<{ user: IUser; temporaryPassword?: string }> {
  const existing = await User.findOne({ email: data.email });
  if (existing) {
    throw AppError.conflict('A user with this email already exists');
  }

  if (data.role === 'founder') {
    throw AppError.forbidden('Cannot create an additional founder');
  }

  const temporaryPassword = data.password || randomBytes(8).toString('hex');
  const passwordHash = await hashPassword(temporaryPassword);

  const user = await User.create({
    email: data.email,
    passwordHash,
    name: data.name,
    role: data.role,
    status: 'active',
    mustChangePassword: true,
    createdBy: creator._id,
    updatedBy: creator._id,
  });

  await logActivity({
    userId: creator._id,
    userEmail: creator.email,
    action: 'create',
    entity: 'user',
    entityId: user.id,
    summary: `Created user ${user.email} with role ${user.role}`,
  });

  return { user, temporaryPassword };
}

export async function updateUser(
  userId: string,
  updates: {
    name?: string;
    role?: UserRole;
    status?: 'active' | 'disabled';
  },
  currentUser: IUser,
): Promise<IUser> {
  const user = await User.findById(userId);
  if (!user) {
    throw AppError.notFound('User not found');
  }

  // Enforce Founder immutability rules:
  // "The Founder can never be disabled, demoted or deleted."
  if (user.role === 'founder') {
    if (updates.status === 'disabled') {
      throw AppError.forbidden('The founder cannot be disabled');
    }
    if (updates.role && updates.role !== 'founder') {
      throw AppError.forbidden('The founder cannot be demoted');
    }
  }

  // Non-founders cannot elevate anyone to founder
  if (updates.role === 'founder' && currentUser.role !== 'founder') {
    throw AppError.forbidden('Only a founder can assign the founder role');
  }

  // Cofounder cannot demote or modify founder
  if (currentUser.role === 'cofounder' && user.role === 'founder') {
    throw AppError.forbidden('Cofounder cannot modify founder account');
  }

  if (updates.name !== undefined) user.name = updates.name;
  if (updates.role !== undefined) user.role = updates.role;
  if (updates.status !== undefined) user.status = updates.status;
  user.updatedBy = currentUser._id;

  await user.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'user',
    entityId: user.id,
    summary: `Updated user ${user.email}`,
  });

  return user;
}

export async function resetUserPassword(
  userId: string,
  currentUser: IUser,
  newPassword?: string,
): Promise<{ temporaryPassword: string }> {
  const user = await User.findById(userId);
  if (!user) {
    throw AppError.notFound('User not found');
  }

  if (user.role === 'founder' && currentUser.id !== user.id) {
    throw AppError.forbidden('Cannot reset password of the founder');
  }

  const temporaryPassword = newPassword || randomBytes(8).toString('hex');
  user.passwordHash = await hashPassword(temporaryPassword);
  user.mustChangePassword = true;
  user.updatedBy = currentUser._id;
  await user.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'reset_password',
    entity: 'user',
    entityId: user.id,
    summary: `Reset password for user ${user.email}`,
  });

  return { temporaryPassword };
}
