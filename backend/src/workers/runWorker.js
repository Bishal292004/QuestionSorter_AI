import { logger } from '../utils/logger.js';
import { startBackgroundWorker, stopBackgroundWorker } from './jobWorker.js';

logger.info('job', 'Starting standalone background job worker...');
startBackgroundWorker();

process.on('SIGINT', () => {
  logger.info('job', 'Shutting down standalone worker...');
  stopBackgroundWorker();
  process.exit(0);
});
