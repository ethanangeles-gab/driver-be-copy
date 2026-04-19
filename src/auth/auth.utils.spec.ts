import { BadRequestException } from '@nestjs/common';
import {
  isEmailLike,
  normalizeEmail,
  normalizeMobileToE164,
} from './auth.utils.js';

describe('auth.utils', () => {
  it('normalizes emails to lowercase trimmed values', () => {
    expect(normalizeEmail(' USER@Example.com ')).toBe('user@example.com');
  });

  it('normalizes 10-digit local mobile numbers to E.164', () => {
    expect(normalizeMobileToE164('9123456789')).toBe('+639123456789');
  });

  it('normalizes 11-digit mobile numbers with leading zero to E.164', () => {
    expect(normalizeMobileToE164('09123456789')).toBe('+639123456789');
  });

  it('throws when the mobile number is invalid', () => {
    expect(() => normalizeMobileToE164('12345')).toThrow(BadRequestException);
  });

  it('detects email-like identifiers', () => {
    expect(isEmailLike('user@example.com')).toBe(true);
    expect(isEmailLike('9123456789')).toBe(false);
  });
});
