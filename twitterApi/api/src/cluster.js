/**
 * Cluster mode entry point — spawns 4 worker processes.
 * Each worker runs the full Express server independently.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const cluster = require('cluster');
const os = require('os');
const log = require('./utils/logger');

const WORKERS = parseInt(process.env.CLUSTER_WORKERS || '4', 10);

if (cluster.isPrimary) {
  log.info(`[Cluster] Primary ${process.pid} starting ${WORKERS} workers`);

  for (let i = 0; i < WORKERS; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker, code, signal) => {
    log.warn(`[Cluster] Worker ${worker.process.pid} exited (code=${code}, signal=${signal}). Replacing...`);
    cluster.fork();
  });

  // Graceful shutdown: forward SIGTERM to all workers
  const shutdown = () => {
    log.info('[Cluster] Primary received shutdown signal, stopping workers...');
    for (const id in cluster.workers) {
      cluster.workers[id].process.kill('SIGTERM');
    }
    setTimeout(() => process.exit(0), 35000); // force exit after 35s
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} else {
  require('./index');
}
