import { Request, Response, NextFunction } from 'express';
import { ResourceModule, Action, hasPermission } from '../utils/permissions';
import { AppError } from '../errors';

export function requirePermission(module: ResourceModule, action: Action) {
  return function requirePermissionMiddleware<P>(
    req: Request<P>,
    _res: Response,
    next: NextFunction,
  ): void {
    if (!req.user) {
      throw AppError.unauthorized('Authentication required');
    }

    const userRole = req.user.role;
    const allowed = hasPermission(userRole, module, action);

    if (!allowed) {
      throw AppError.forbidden(
        `Your role (${userRole}) is not permitted to perform '${action}' on '${module}'`,
      );
    }

    next();
  };
}
