import { createSign } from 'node:crypto';

const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
export function jwt(header, claims, algorithm, key) {
  const unsigned = `${b64(header)}.${b64(claims)}`;
  return `${unsigned}.${createSign(algorithm).update(unsigned).sign(key, 'base64url')}`;
}
