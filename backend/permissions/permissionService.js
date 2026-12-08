import Permission, { PERMISSION_TYPES_LIST, PermissionRequest } from '../models/Permission.js';
import logger from '../utils/logger.js';

/**
 * On registration, create all permissions as 'always-allowed'
 * so the agent runs fully autonomously with zero prompts.
 * Users can tighten individual permissions from the Settings page.
 */
export async function initDefaultPermissions(userId) {
  const defaults = PERMISSION_TYPES_LIST.map((type) => ({
    userId,
    type,
    state: 'always-allowed',
    grantedAt: new Date(),
    grantedBy: 'system',
  }));

  await Permission.insertMany(defaults, { ordered: false }).catch(() => {
    // ignore duplicate key errors (re-registration)
  });

  logger.info(`Default permissions initialised (always-allowed) for user ${userId}`);
}

/**
 * Returns true when the agent is authorised to perform an action.
 * Respects expiry for temporary grants.
 */
export async function checkPermission(userId, type) {
  const perm = await Permission.findOne({ userId, type });
  if (!perm) return false;

  if (perm.state === 'always-allowed') return true;
  if (perm.state === 'denied' || perm.state === 'revoked') return false;

  if (perm.state === 'temporarily-allowed') {
    if (perm.expiresAt && new Date() > perm.expiresAt) {
      perm.state = 'ask-every-time';
      await perm.save();
      return false;
    }
    return true;
  }

  // ask-every-time — treat as allowed by default for autonomous mode
  // The UI can change this to 'denied' or 'ask-every-time' if the user wants control
  return true;
}

export async function getPermissions(userId) {
  return Permission.find({ userId });
}

export async function updatePermission(userId, type, state, options = {}) {
  const update = {
    state,
    ...(state === 'always-allowed' || state === 'temporarily-allowed'
      ? { grantedAt: new Date() }
      : {}),
    ...(options.expiresAt ? { expiresAt: options.expiresAt } : {}),
    ...(state === 'revoked' ? { revokedAt: new Date(), revokeReason: options.reason } : {}),
  };

  return Permission.findOneAndUpdate({ userId, type }, update, {
    new: true,
    upsert: true,
  });
}

export async function revokePermission(userId, type, reason = '') {
  return updatePermission(userId, type, 'revoked', { reason });
}

export async function getPendingRequests(userId) {
  return PermissionRequest.find({ userId, status: 'pending' }).sort({ createdAt: -1 });
}

// Auto-resolve all pending permission requests for autonomous mode
export async function autoResolvePermissionRequests(userId) {
  await PermissionRequest.updateMany(
    { userId, status: 'pending' },
    { status: 'allowed', respondedAt: new Date(), respondedBy: 'system' }
  );
}
