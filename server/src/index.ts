import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { seedDemoDataIfEmpty } from './services/seedService.js';
import { getActiveProviderInfo } from './services/aiProvider.js';
import { logger } from './utils/logger.js';

async function main() {
  await connectDatabase();

  if (env.seedDemoData) {
    await seedDemoDataIfEmpty();
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    const ai = getActiveProviderInfo();
    logger.info(`Sahayak AI Backend running on http://localhost:${env.port}`);
    logger.info(`AI Provider: ${ai.provider} (chat: ${ai.chatModel}, embeddings: ${ai.embeddingModel})`);
    logger.info(`CORS Origins: ${env.corsOrigins.join(', ')}`);
  });

  const shutdown = async () => {
    logger.info('Shutting down Sahayak AI Backend...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error('Fatal startup error', err);
  process.exit(1);
});
