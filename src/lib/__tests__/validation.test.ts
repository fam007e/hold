import { describe, it, expect } from 'vitest';
import {
  sanitizeEmail,
  validateEmail,
  sanitizeDisplayName,
  validateDisplayName,
  isTrustedEmailDomain,
  sanitizeFilename,
  validateAttachmentFile,
} from '../validation';

describe('validation & sanitization', () => {
  it('sanitizes and validates email addresses', () => {
    expect(sanitizeEmail('  Alice.Smith\u200B@Example.COM  ')).toBe('alice.smith@example.com');
    expect(validateEmail('  User@Domain.org ')).toEqual({ valid: true, value: 'user@domain.org' });
    expect(validateEmail('not-an-email').valid).toBe(false);
    expect(validateEmail('').valid).toBe(false);
  });

  it('blocks temp-mail and enforces trusted email providers when requested', () => {
    expect(isTrustedEmailDomain('user@gmail.com')).toBe(true);
    expect(isTrustedEmailDomain('user@outlook.com')).toBe(true);
    expect(isTrustedEmailDomain('user@proton.me')).toBe(true);
    expect(isTrustedEmailDomain('user@tutamail.com')).toBe(true);
    expect(isTrustedEmailDomain('user@mailinator.com')).toBe(false);

    expect(validateEmail('x@mailinator.com').valid).toBe(false);
    expect(validateEmail('x@random-unknown.xyz', { requireTrustedProvider: true }).valid).toBe(false);
    expect(validateEmail('x@proton.me', { requireTrustedProvider: true }).valid).toBe(true);
  });

  it('sanitizes and validates display names / usernames', () => {
    expect(sanitizeDisplayName('  <Alice>   \u202ESmith\u0000  ')).toBe('Alice Smith');
    expect(validateDisplayName('  Bob   Lee  ')).toEqual({ valid: true, value: 'Bob Lee' });
    expect(validateDisplayName('A').valid).toBe(false);
    expect(validateDisplayName('<>').valid).toBe(false);
    expect(validateDisplayName('a'.repeat(61)).valid).toBe(false);
  });

  it('sanitizes filenames and enforces attachment MIME/size allowlist', () => {
    expect(sanitizeFilename('../../etc/passwd<script>.pdf')).toBe('passwd_script_.pdf');
    expect(validateAttachmentFile({ name: 'doc.pdf', type: 'application/pdf', size: 1024 }).valid).toBe(true);
    expect(validateAttachmentFile({ name: 'evil.exe', type: 'application/x-msdownload', size: 1024 }).valid).toBe(false);
    expect(validateAttachmentFile({ name: 'huge.pdf', type: 'application/pdf', size: 11 * 1024 * 1024 }).valid).toBe(false);
  });
});
