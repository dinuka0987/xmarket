import { createServer } from 'node:http';
import { app } from './app.js';
import { config, db } from './config/index.js';
import { attachMarketSockets } from './websocket/market.js';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
if (
  (config.SERVE_FRONTEND === 'true' ||
    (config.NODE_ENV === 'production' && config.SERVE_FRONTEND !== 'false')) &&
  !existsSync(fileURLToPath(new URL('../../frontend/dist/index.html', import.meta.url)))
) {
  throw new Error('Frontend build is missing. Run npm run build before starting XMarket.');
}
const server = createServer(app);
const closeMarket = attachMarketSockets(server);
server.listen(config.PORT, () => console.log('xmarket API listening on ' + config.PORT));
let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => process.exit(1), 10000);
  deadline.unref();
  closeMarket();
  server.close(() => {
    void db.$disconnect().finally(() => {
      clearTimeout(deadline);
    });
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
