import { env } from './config/env.js';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { startOrderProgression } from './lib/order-progression.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`Swarnika API listening on http://localhost:${env.PORT}`);
});
const stopProgression = startOrderProgression(env.DEMO_ORDER_PROGRESSION_MINUTES);

async function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  stopProgression();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
