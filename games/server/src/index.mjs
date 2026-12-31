import { createServer } from 'node:http';
import { buildHandler } from './app.mjs';

const { handler, config } = await buildHandler();
const server = createServer(handler);
server.requestTimeout = 20000;
server.headersTimeout = 10000;
server.listen(config.port, () => console.log(`listening on ${config.port}`));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
