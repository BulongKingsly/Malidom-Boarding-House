import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

export const PASSWORD_RESET_OTP_TTL_MS = 5 * 60 * 1000;
export const PASSWORD_RESET_OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const PASSWORD_RESET_OTP_MAX_ATTEMPTS = 5;

export function generateNumericOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function generateOtpSalt(): string {
  return randomBytes(16).toString('hex');
}

export function hashOtpCode(code: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${code.trim()}`).digest('hex');
}

export function verifyOtpHash(code: string, salt: string, expectedHash: string): boolean {
  const actualHash = hashOtpCode(code, salt);
  const actualBuf = Buffer.from(actualHash, 'hex');
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (actualBuf.length === 0 || actualBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(actualBuf, expectedBuf);
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) {
    return 'your registered mobile number';
  }
  const normalized = digits.startsWith('63') && digits.length === 12
    ? `0${digits.slice(2)}`
    : digits;
  const prefix = normalized.slice(0, 2);
  const suffix = normalized.slice(-2);
  const maskedMiddle = '*'.repeat(Math.max(normalized.length - 4, 4));
  return `${prefix}${maskedMiddle}${suffix}`;
}

export function buildPasswordResetOtpSms(code: string): string {
  return `Malidom Boarding House: Your password reset verification code is ${code}. It expires in 5 minutes. Do not share this code.`;
}
