import { createPrivateKey } from 'node:crypto';

/** Reads and checks the environment once. Throws rather than run half-configured. */
export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production' || !!env.VERCEL;
  const missing = production ? ['VERIFY_SIGNING_KEY', 'DATABASE_URL'].filter((k) => !env[k]) : [];
  if (missing.length) throw new Error(`Missing environment: ${missing.join(', ')}`);
  return {
    port: Number(env.PORT) || 8080,
    trustProxy: env.TRUST_PROXY === '1' || !!env.VERCEL,
    databaseUrl: env.DATABASE_URL || '',
    signingKey: env.VERIFY_SIGNING_KEY
      ? createPrivateKey({ key: Buffer.from(env.VERIFY_SIGNING_KEY, 'base64'), format: 'der', type: 'pkcs8' })
      : null,
    google: env.GOOGLE_SERVICE_ACCOUNT ? JSON.parse(env.GOOGLE_SERVICE_ACCOUNT) : null,
    apple: env.APPLE_KEY ? { key: env.APPLE_KEY.replace(/\\n/g, '\n'), keyId: env.APPLE_KEY_ID, issuerId: env.APPLE_ISSUER_ID } : null,
    supportEmail: env.SUPPORT_EMAIL || '',
    publisher: env.PUBLISHER_NAME || '',
  };
}
