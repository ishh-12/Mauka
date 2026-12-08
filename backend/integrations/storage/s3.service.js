/**
 * Local File Storage Service
 * Replaces AWS S3 — stores files on local disk under ./uploads/
 * Drop-in compatible: same function signatures as the S3 version.
 * Swap back to S3 by replacing this file when cloud storage is needed.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import logger from '../../utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOAD_ROOT = path.resolve(
  process.env.UPLOAD_DIR || path.join(__dirname, '../../../uploads')
);

// Ensure root upload directory exists
if (!fs.existsSync(UPLOAD_ROOT)) {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

function fullPath(key) {
  // key looks like: documents/userId/resumes/resumeId/v1.docx
  const target = path.join(UPLOAD_ROOT, key);
  // Safety: prevent path traversal
  if (!target.startsWith(UPLOAD_ROOT)) {
    throw new Error('Invalid file path');
  }
  return target;
}

export async function uploadToS3(key, buffer, contentType) {
  const target = fullPath(key);
  const dir = path.dirname(target);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(target, buffer);
  logger.info(`[Storage] Saved: ${key}`);
  return key;
}

export async function downloadFromS3(key) {
  const target = fullPath(key);
  if (!fs.existsSync(target)) throw new Error(`File not found: ${key}`);
  return fs.readFileSync(target);
}

export async function deleteFromS3(key) {
  const target = fullPath(key);
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
    logger.info(`[Storage] Deleted: ${key}`);
  }
}

/**
 * Returns a local HTTP URL the client can use to download the file.
 * The API server exposes /uploads/** as a static route.
 */
export async function getSignedUrl(key, expiresIn = 3600) {
  return `/uploads/${key}`;
}

export function getPublicUrl(key) {
  return `/uploads/${key}`;
}
