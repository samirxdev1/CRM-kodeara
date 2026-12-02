import { Request, Response, NextFunction } from 'express';
import { hashToken } from '../utils/crypto';
import { ApiKey } from '../models/ApiKey';
import { AppError } from '../errors';

export async function requireApiKey<P>(
  req: Request<P>,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const apiKeyHeader = req.headers['x-api-key'];
  if (!apiKeyHeader || typeof apiKeyHeader !== 'string') {
    throw AppError.unauthorized('Missing X-API-Key header');
  }

  const keyHash = hashToken(apiKeyHeader.trim());
  const keyRecord = await ApiKey.findOne({ keyHash });

  if (!keyRecord) {
    throw AppError.unauthorized('Invalid API key');
  }

  if (keyRecord.expiresAt && keyRecord.expiresAt < new Date()) {
    throw AppError.unauthorized('API key has expired');
  }

  // Update last used timestamp in background
  ApiKey.updateOne({ _id: keyRecord._id }, { lastUsedAt: new Date() })
    .exec()
    .catch(() => {});

  next();
}
