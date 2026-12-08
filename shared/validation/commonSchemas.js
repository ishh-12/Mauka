export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}
