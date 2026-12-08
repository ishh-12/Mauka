import {
  getPermissions,
  updatePermission,
  revokePermission,
} from '../permissions/permissionService.js';
import { PERMISSION_TYPES_LIST } from '../models/Permission.js';
import { sendSuccess } from '../utils/response.js';
import { createError } from '../utils/errors.js';

const VALID_STATES = ['always-allowed', 'ask-every-time', 'once', 'never-allowed'];

export async function listPermissions(req, res) {
  const permissions = await getPermissions(req.userId);
  sendSuccess(res, { permissions });
}

export async function patchPermission(req, res, next) {
  const { state, expiresAt } = req.body;
  if (!state || !VALID_STATES.includes(state)) {
    return next(createError(400, `Invalid permission state. Allowed: ${VALID_STATES.join(', ')}`));
  }
  const permission = await updatePermission(req.userId, req.params.type, state, { expiresAt });
  sendSuccess(res, { permission }, 'Permission updated');
}

export async function postRevokePermission(req, res) {
  const permission = await revokePermission(req.userId, req.params.type, req.body?.reason);
  sendSuccess(res, { permission }, 'Permission revoked');
}

export async function resetAllPermissions(req, res) {
  for (const type of PERMISSION_TYPES_LIST) {
    await updatePermission(req.userId, type, 'always-allowed');
  }
  sendSuccess(res, {}, 'All permissions reset to always-allowed (autonomous mode)');
}
