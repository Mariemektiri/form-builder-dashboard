import test from 'node:test';
import assert from 'node:assert/strict';
import { createOtpStore, generateOtp, MAX_ATTEMPTS, OTP_TTL_MS } from '../utils/otp.js';

test('generateOtp renvoie 6 chiffres', () => {
  for (let i = 0; i < 200; i++) assert.match(generateOtp(), /^\d{6}$/);
});

test('un OTP valide est accepté une seule fois', () => {
  const store = createOtpStore();
  const otp = store.issue('a@b.com');
  assert.equal(store.verify('a@b.com', otp), true);
  assert.equal(store.verify('a@b.com', otp), false);
});

test('un mauvais OTP est refusé', () => {
  const store = createOtpStore();
  store.issue('a@b.com');
  assert.equal(store.verify('a@b.com', '000000'), false);
});

test('un OTP expiré est refusé', () => {
  let t = 0;
  const store = createOtpStore(() => t);
  const otp = store.issue('a@b.com');
  t = OTP_TTL_MS + 1;
  assert.equal(store.verify('a@b.com', otp), false);
});

test('le nombre de tentatives est limité', () => {
  const store = createOtpStore();
  const otp = store.issue('a@b.com');
  for (let i = 0; i < MAX_ATTEMPTS; i++) store.verify('a@b.com', 'x');
  assert.equal(store.verify('a@b.com', otp), false);
});

test('email inconnu refusé', () => {
  assert.equal(createOtpStore().verify('z@z.com', '123456'), false);
});
