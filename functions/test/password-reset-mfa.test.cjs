const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  generateNumericOtp,
  generateOtpSalt,
  hashOtpCode,
  verifyOtpHash,
  maskPhoneNumber,
  buildPasswordResetOtpSms
} = require('../lib/password-reset-mfa.js');

test('generateNumericOtp returns a 6-digit numeric string', () => {
  for (let i = 0; i < 20; i++) {
    const otp = generateNumericOtp();
    assert.match(otp, /^\d{6}$/);
  }
});

test('hashOtpCode and verifyOtpHash verify matching codes and reject wrong codes', () => {
  const salt = generateOtpSalt();
  const hash = hashOtpCode('482910', salt);

  assert.equal(verifyOtpHash('482910', salt, hash), true);
  assert.equal(verifyOtpHash('482911', salt, hash), false);
  assert.equal(verifyOtpHash('482910', 'wrong-salt', hash), false);
});

test('maskPhoneNumber conceals middle digits for local and +63 numbers', () => {
  assert.equal(maskPhoneNumber('09605031826'), '09*******26');
  assert.equal(maskPhoneNumber('+639605031826'), '09*******26');
});

test('buildPasswordResetOtpSms stays within a single 160-character SMS segment', () => {
  const message = buildPasswordResetOtpSms('123456');
  assert.match(message, /123456/);
  assert.match(message, /5 minutes/);
  assert.ok(message.length <= 160);
});
