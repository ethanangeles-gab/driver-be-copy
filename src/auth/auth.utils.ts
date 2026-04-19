import { BadRequestException } from '@nestjs/common';

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeMobileToE164(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, '');

  if (digits.length === 10) {
    return `+63${digits}`;
  }

  if (digits.length === 11 && digits.startsWith('0')) {
    return `+63${digits.slice(1)}`;
  }

  if (digits.length >= 11 && digits.length <= 15 && digits.startsWith('63')) {
    return `+${digits}`;
  }

  if (trimmed.startsWith('+') && digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }

  if (digits.length >= 10 && digits.length <= 15) {
    return `+${digits}`;
  }

  throw new BadRequestException('Invalid mobile number.');
}

export function isEmailLike(value: string): boolean {
  return value.includes('@');
}
