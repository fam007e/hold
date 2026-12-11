const BIDI_AND_ZW_CHARS = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Allowlist of renowned, authentic email providers.
 */
export const TRUSTED_EMAIL_DOMAINS = new Set<string>([
  // Google
  'gmail.com',
  'googlemail.com',
  // Microsoft
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  // Proton
  'proton.me',
  'protonmail.com',
  'protonmail.ch',
  'pm.me',
  // Tuta (Tutanota)
  'tuta.com',
  'tuta.io',
  'tutamail.com',
  'tutanota.com',
  'tutanota.de',
  'keemail.me',
  // Apple
  'icloud.com',
  'me.com',
  'mac.com',
  // Yahoo / Fastmail / Zoho / GMX
  'yahoo.com',
  'ymail.com',
  'fastmail.com',
  'fastmail.fm',
  'zoho.com',
  'zohomail.com',
  'gmx.com',
  'gmx.net',
]);

/**
 * Explicit blocklist of common disposable / temp-mail domains.
 */
export const DISPOSABLE_EMAIL_DOMAINS = new Set<string>([
  'mailinator.com',
  'guerrillamail.com',
  'guerrillamail.org',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'yopmail.com',
  'throwawaymail.com',
  'sharklasers.com',
  'getnada.com',
  'trashmail.com',
  'dispostable.com',
  'maildrop.cc',
  'burnermail.io',
  'mohmal.com',
]);

function stripInvisibleChars(raw: string): string {
  let out = '';
  for (const ch of raw.replace(BIDI_AND_ZW_CHARS, '')) {
    const code = ch.charCodeAt(0);
    if (code > 0x1f && code !== 0x7f) {
      out += ch;
    }
  }
  return out;
}

/**
 * Normalize and sanitize an email address.
 * Strips invisible/control characters, trims whitespace, and lowercases.
 */
export function sanitizeEmail(raw: string): string {
  return stripInvisibleChars(raw).trim().toLowerCase();
}

export function getEmailDomain(email: string): string {
  const atIndex = email.lastIndexOf('@');
  return atIndex >= 0 ? email.slice(atIndex + 1) : '';
}

export function isTrustedEmailDomain(email: string): boolean {
  const domain = getEmailDomain(sanitizeEmail(email));
  if (!domain || DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return false;
  }
  return TRUSTED_EMAIL_DOMAINS.has(domain);
}

/**
 * Validate a sanitized email address.
 * Optionally enforces the trusted email provider allowlist (e.g. on signup).
 */
export function validateEmail(
  raw: string,
  options: { requireTrustedProvider?: boolean } = {}
): { valid: boolean; value: string; error?: string } {
  const value = sanitizeEmail(raw);
  if (!value) {
    return { valid: false, value, error: 'Email is required' };
  }
  if (value.length > 254 || !EMAIL_REGEX.test(value)) {
    return { valid: false, value, error: 'Please enter a valid email address' };
  }
  const domain = getEmailDomain(value);
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return { valid: false, value, error: 'Disposable or temporary email addresses are not allowed' };
  }
  if (options.requireTrustedProvider && !TRUSTED_EMAIL_DOMAINS.has(domain)) {
    return {
      valid: false,
      value,
      error: 'Please use a supported email provider (e.g., Gmail, Outlook, Proton, Tuta, iCloud)',
    };
  }
  return { valid: true, value };
}

/**
 * Sanitize a user display name / username.
 * Strips control/bidi chars and angle brackets, collapses whitespace, and trims.
 */
export function sanitizeDisplayName(raw: string): string {
  return stripInvisibleChars(raw)
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validate a sanitized display name / username.
 */
export function validateDisplayName(raw: string): { valid: boolean; value: string; error?: string } {
  const value = sanitizeDisplayName(raw);
  if (value.length < 2) {
    return { valid: false, value, error: 'Name must be at least 2 characters' };
  }
  if (value.length > 60) {
    return { valid: false, value, error: 'Name must be 60 characters or fewer' };
  }
  return { valid: true, value };
}

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10MB

export const ALLOWED_ATTACHMENT_TYPES = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/csv',
]);

/**
 * Strip path separators and unsafe characters from an uploaded filename.
 */
export function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() || 'attachment';
  const cleaned = stripInvisibleChars(base)
    .replace(/[<>:"|?*]/g, '_')
    .trim();
  return cleaned.slice(0, 120) || 'attachment';
}

/**
 * Validate attachment MIME type and size before client-side encryption/upload.
 */
export function validateAttachmentFile(file: { name: string; type: string; size: number }): {
  valid: boolean;
  sanitizedName: string;
  error?: string;
} {
  const sanitizedName = sanitizeFilename(file.name);
  if (file.size <= 0) {
    return { valid: false, sanitizedName, error: 'File is empty' };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return { valid: false, sanitizedName, error: 'File must be smaller than 10MB' };
  }
  if (!ALLOWED_ATTACHMENT_TYPES.has(file.type)) {
    return {
      valid: false,
      sanitizedName,
      error: 'Unsupported file type. Allowed: PDF, PNG, JPEG, WebP, TXT, CSV',
    };
  }
  return { valid: true, sanitizedName };
}
