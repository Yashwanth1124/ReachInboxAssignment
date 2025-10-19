/**
 * Centralized logging configuration using Pino
 */

import pino from 'pino';

// Create logger instance
const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV === 'development' ? {
    target: 'pino-pretty',
    options: {
      colorize: true,
      translateTime: 'SYS:standard',
      ignore: 'pid,hostname'
    }
  } : undefined,
  formatters: {
    level: (label) => {
      return { level: label };
    }
  },
  timestamp: pino.stdTimeFunctions.isoTime
});

// Create child loggers for different services
export const emailLogger = logger.child({ service: 'email-sync' });
export const aiLogger = logger.child({ service: 'ai-service' });
export const esLogger = logger.child({ service: 'elasticsearch' });
export const webhookLogger = logger.child({ service: 'webhooks' });
export const apiLogger = logger.child({ service: 'api' });

// Default logger
export default logger;
