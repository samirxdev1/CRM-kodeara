import { randomUUID } from 'crypto';
import { User, IUser } from '../models/User';
import { RefreshToken } from '../models/RefreshToken';
import { AppError } from '../errors';
import {
  hashPassword,
  comparePassword,
  signAccessToken,
  generateRefreshToken,
  hashToken,
} from '../utils/crypto';
import { withTransaction } from '../db';
import { logActivity } from './activityService';

export async function getSetupStatus(): Promise<{ needsSetup: boolean }> {
  const count = await User.countDocuments();
  return { needsSetup: count === 0 };
}

export async function setupFounder(data: {
  email: string;
  password: string;
  name: string;
}): Promise<{ user: IUser; accessToken: string; refreshToken: string }> {
  return withTransaction(async (session) => {
    const existingCount = await User.countDocuments().session(session || null);
    if (existingCount > 0) {
      throw AppError.conflict('Setup has already been completed. Founder already exists.');
    }

    const passwordHash = await hashPassword(data.password);
    const users = await User.create(
      [
        {
          email: data.email,
          passwordHash,
          name: data.name,
          role: 'founder',
          status: 'active',
          mustChangePassword: false,
        },
      ],
      { session: session || undefined },
    );

    const user = users[0];
    const accessToken = signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const rawRefreshToken = generateRefreshToken();
    const tokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await RefreshToken.create(
      [
        {
          userId: user._id,
          tokenHash,
          family: randomUUID(),
          expiresAt,
        },
      ],
      { session: session || undefined },
    );

    await logActivity({
      userId: user._id,
      userEmail: user.email,
      action: 'setup',
      entity: 'user',
      entityId: user.id,
      summary: `Initial system setup completed by ${user.name} (${user.email})`,
    });

    return { user, accessToken, refreshToken: rawRefreshToken };
  });
}

export async function loginUser(
  email: string,
  pass: string,
): Promise<{ accessToken: string; refreshToken: string; user: IUser }> {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw AppError.unauthorized('Invalid email or password');
  }

  const isMatch = await comparePassword(pass, user.passwordHash);
  if (!isMatch) {
    throw AppError.unauthorized('Invalid email or password');
  }

  if (user.status === 'disabled') {
    throw AppError.forbidden('Your account is deactivated. Contact an administrator.');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  const rawRefreshToken = generateRefreshToken();
  const tokenHash = hashToken(rawRefreshToken);
  const family = randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    family,
    expiresAt,
  });

  await logActivity({
    userId: user._id,
    userEmail: user.email,
    action: 'login',
    entity: 'user',
    entityId: user.id,
    summary: `User ${user.email} logged in`,
  });

  return { accessToken, refreshToken: rawRefreshToken, user };
}

export async function refreshTokens(
  rawRefreshToken: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const tokenHash = hashToken(rawRefreshToken);
  const tokenDoc = await RefreshToken.findOne({ tokenHash });

  if (!tokenDoc) {
    throw AppError.unauthorized('Invalid refresh token');
  }

  // Token reuse detection!
  if (tokenDoc.revokedAt) {
    // Revoke all tokens in this family immediately!
    await RefreshToken.updateMany({ family: tokenDoc.family }, { revokedAt: new Date() });
    throw AppError.unauthorized('Refresh token reuse detected. Access revoked.');
  }

  // Check expiration
  if (tokenDoc.expiresAt < new Date()) {
    throw AppError.unauthorized('Refresh token expired');
  }

  const user = await User.findById(tokenDoc.userId);
  if (!user || user.status === 'disabled') {
    throw AppError.unauthorized('User not found or disabled');
  }

  // Rotate token atomically
  const newRawRefreshToken = generateRefreshToken();
  const newTokenHash = hashToken(newRawRefreshToken);
  const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  tokenDoc.revokedAt = new Date();
  tokenDoc.replacedByTokenHash = newTokenHash;
  await tokenDoc.save();

  await RefreshToken.create({
    userId: user._id,
    tokenHash: newTokenHash,
    family: tokenDoc.family,
    expiresAt: newExpiresAt,
  });

  const accessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return { accessToken, refreshToken: newRawRefreshToken };
}

export async function logoutUser(rawRefreshToken?: string): Promise<void> {
  if (rawRefreshToken) {
    const tokenHash = hashToken(rawRefreshToken);
    await RefreshToken.updateOne({ tokenHash }, { revokedAt: new Date() });
  }
}

export async function changePassword(
  userId: string,
  currentPass: string,
  newPass: string,
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw AppError.notFound('User not found');
  }

  const isMatch = await comparePassword(currentPass, user.passwordHash);
  if (!isMatch) {
    throw AppError.badRequest('Current password is incorrect');
  }

  user.passwordHash = await hashPassword(newPass);
  user.mustChangePassword = false;
  await user.save();

  // Revoke all existing refresh tokens for security
  await RefreshToken.updateMany({ userId: user._id }, { revokedAt: new Date() });

  await logActivity({
    userId: user._id,
    userEmail: user.email,
    action: 'change_password',
    entity: 'user',
    entityId: user.id,
    summary: `User ${user.email} changed password`,
  });
}
