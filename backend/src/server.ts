import http from 'node:http';
import { createApp } from './app.js';
import { testDatabaseConnection } from './config/database.js';
import { env } from './config/env.js';
import { setupSocketServer } from './sockets/index.js';

const app = createApp();
const server = http.createServer(app);
setupSocketServer(server);

async function start() {
  const dbOk = await testDatabaseConnection();
  if (!dbOk) {
    console.warn('[TOGETHR] Warning: Could not initialize embedded SQLite database.');
  } else {
    console.info('[TOGETHR] Embedded SQLite database initialized.');
  }

  server.listen(env.PORT, '0.0.0.0', () => {
    console.info(`[TOGETHR] Backend + Socket.IO listening on http://127.0.0.1:${env.PORT}`);
  });
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
