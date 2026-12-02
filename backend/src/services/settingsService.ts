import { Setting, ISetting } from '../models/Setting';
import { ApiKey, IApiKey } from '../models/ApiKey';
import { IUser } from '../models/User';
import { AppError } from '../errors';
import { generateApiKey } from '../utils/crypto';
import { logActivity } from './activityService';

export async function getSettings(): Promise<ISetting> {
  let settings = await Setting.findOne();
  if (!settings) {
    settings = await Setting.create({});
  }
  return settings;
}

export async function updateSettings(
  data: Partial<ISetting>,
  currentUser: IUser,
): Promise<ISetting> {
  let settings = await Setting.findOne();
  if (!settings) {
    settings = new Setting({});
  }

  if (data.company) {
    settings.company = { ...settings.company, ...data.company };
  }
  if (data.defaults) {
    settings.defaults = { ...settings.defaults, ...data.defaults };
  }
  if (data.numbering) {
    settings.numbering = { ...settings.numbering, ...data.numbering };
  }
  if (data.paymentDetails) {
    settings.paymentDetails = { ...settings.paymentDetails, ...data.paymentDetails };
  }
  settings.updatedBy = currentUser._id;

  await settings.save();

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'update',
    entity: 'settings',
    entityId: settings.id,
    summary: `Settings updated by ${currentUser.name}`,
  });

  return settings;
}

export async function listApiKeys(): Promise<IApiKey[]> {
  return ApiKey.find().sort({ createdAt: -1 });
}

export async function createApiKeyRecord(
  name: string,
  currentUser: IUser,
): Promise<{ apiKey: IApiKey; rawKey: string }> {
  const { rawKey, keyHash, keyPrefix } = generateApiKey();

  const apiKey = await ApiKey.create({
    name,
    keyHash,
    keyPrefix,
    role: 'lead_creator',
    createdBy: currentUser._id,
    updatedBy: currentUser._id,
  });

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'create',
    entity: 'settings',
    entityId: apiKey.id,
    summary: `Created API key '${name}' (${keyPrefix}...)`,
  });

  return { apiKey, rawKey };
}

export async function deleteApiKeyRecord(id: string, currentUser: IUser): Promise<void> {
  const deleted = await ApiKey.findByIdAndDelete(id);
  if (!deleted) {
    throw AppError.notFound('API key not found');
  }

  await logActivity({
    userId: currentUser._id,
    userEmail: currentUser.email,
    action: 'delete',
    entity: 'settings',
    entityId: id,
    summary: `Deleted API key '${deleted.name}'`,
  });
}
