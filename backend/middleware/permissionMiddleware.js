import { checkPermission } from '../permissions/permissionService.js';
import { createError } from '../utils/errors.js';

export function requirePermission(actionType) {
  return async (req, _res, next) => {
    try {
      const result = await checkPermission(req.userId, actionType, {
        path: req.originalUrl,
        method: req.method,
      });
      if (result.allowed) return next();
      return next(createError(403, result.reason || `Permission required for ${actionType}`, 'PERMISSION_REQUIRED'));
    } catch (err) {
      return next(err);
    }
  };
}
