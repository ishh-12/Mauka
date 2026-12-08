import cron from 'node-cron';
import logger from '../utils/logger.js';

let started = false;

export function startJobDiscoveryScheduler() {
  if (started) return;
  started = true;

  const runSync = async () => {
    try {
      const { runJobDiscovery } = await import('../agents/jobDiscoveryAgent.js');
      const result = await runJobDiscovery('system');
      logger.info(`[JobDiscoveryScheduler] Synced roles: discovered=${result.discovered}, updated=${result.updated}`);
    } catch (err) {
      logger.warn(`[JobDiscoveryScheduler] Sync cycle skipped: ${err.message}`);
    }
  };

  // Run once shortly after boot, then every 30 minutes
  setImmediate(runSync);
  cron.schedule('*/30 * * * *', runSync);
  logger.info('[JobDiscoveryScheduler] Scheduled every 30 minutes (*/30 * * * *)');
}
