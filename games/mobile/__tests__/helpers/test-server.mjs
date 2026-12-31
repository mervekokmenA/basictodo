// The real server code with stand-in stores; prints its port and public key.
import { generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import { createHandler } from '../../../server/src/http.mjs';
import { memoryLedger } from '../../../server/src/ledger.mjs';
import { createService } from '../../../server/src/service.mjs';

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const stores = { android: async ({ token }) => token.startsWith('paid'), ios: async () => true };
const verify = createService({ stores, ledger: memoryLedger(), signingKey: privateKey });
const server = createServer(createHandler({ verify, config: {} })).listen(0, () =>
  console.log(JSON.stringify({ port: server.address().port, key: publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex') })),
);
