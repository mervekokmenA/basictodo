import { loadConfig } from './config.mjs';
import { createHandler } from './http.mjs';
import { memoryLedger, postgresLedger } from './ledger.mjs';
import { createService } from './service.mjs';
import { appleStore } from './stores/apple.mjs';
import { googleStore } from './stores/google.mjs';

export async function buildHandler(env = process.env) {
  const config = loadConfig(env);
  let ledger = memoryLedger(); // development only; loadConfig requires a database in production
  if (config.databaseUrl) {
    const { default: pg } = await import('pg');
    ledger = postgresLedger(new pg.Pool({ connectionString: config.databaseUrl, max: 5 }));
  }
  const stores = { android: googleStore(config.google), ios: appleStore(config.apple) };
  const verify = createService({ stores, ledger, signingKey: config.signingKey });
  return { handler: createHandler({ verify, config }), config };
}
