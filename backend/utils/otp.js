import crypto from 'node:crypto';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const MAX_ATTEMPTS = 5;

export function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(otp) {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

export function createOtpStore(now = () => Date.now()) {
  const store = new Map();

  return {
    issue(email) {
      const otp = generateOtp();
      store.set(email, { hash: hashOtp(otp), expiresAt: now() + OTP_TTL_MS, attempts: 0 });
      return otp;
    },
    verify(email, otp) {
      const record = store.get(email);
      if (!record) return false;
      if (now() > record.expiresAt || record.attempts >= MAX_ATTEMPTS) {
        store.delete(email);
        return false;
      }
      record.attempts += 1;
      const a = Buffer.from(record.hash);
      const b = Buffer.from(hashOtp(String(otp ?? '')));
      const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
      if (ok) store.delete(email);
      return ok;
    },
  };
}
