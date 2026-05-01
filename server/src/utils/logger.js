/**
 * Centralized logger — console wrapper with timestamps.
 * Swap out for winston/pino in production.
 */

const ts = () => new Date().toISOString();

const logger = {
  info: (...args) => console.log(`[${ts()}] INFO:`, ...args),
  warn: (...args) => console.warn(`[${ts()}] WARN:`, ...args),
  error: (...args) => console.error(`[${ts()}] ERROR:`, ...args),
  debug: (...args) => {
    if (process.env.NODE_ENV === 'development') {
      console.debug(`[${ts()}] DEBUG:`, ...args);
    }
  },
};

export default logger;
