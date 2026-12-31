// Prints a new signing key pair. Keep the private line secret; never commit it.
import { generateKeyPairSync } from 'node:crypto';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
console.log(`VERIFY_SIGNING_KEY=${privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64')}   (server, secret)`);
console.log(`VERIFY_PUBLIC_KEY=${publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex')}   (app, public)`);
