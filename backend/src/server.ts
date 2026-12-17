import { createApp } from './app';
import { env } from './env';
import { prisma } from './db';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`StockFlow API listening on http://localhost:${env.PORT}`);
  console.log(`Environment: ${env.NODE_ENV}`);
});

// Graceful shutdown: stop accepting connections, then close the DB pool.
async function shutdown(signal: string) {
  console.log(`\n${signal} received, shutting down...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
