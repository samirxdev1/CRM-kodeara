import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/crypto';
import { User, IUser } from '../models/User';
import { AppError } from '../errors';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

export async function requireAuth<P>(
  req: Request<P>,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw AppError.unauthorized('Authentication token missing or invalid');
  }

  const token = authHeader.substring(7).trim();
  if (!token) {
    throw AppError.unauthorized('Authentication token missing');
  }

  const payload = verifyAccessToken(token);

  const user = await User.findById(payload.userId);
  if (!user) {
    throw AppError.unauthorized('User associated with token no longer exists');
  }

  if (user.status === 'disabled') {
    throw AppError.forbidden('Your account has been deactivated');
  }

  req.user = user;
  next();
}
