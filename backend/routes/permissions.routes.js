import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import {
  listPermissions,
  patchPermission,
  postRevokePermission,
  resetAllPermissions,
} from '../controllers/permissions.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', listPermissions);
router.post('/reset-all', resetAllPermissions);
router.patch('/:type', patchPermission);
router.post('/:type/revoke', postRevokePermission);

export default router;
