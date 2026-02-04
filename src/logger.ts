/**
 * Structured Logger Interface
 * 
 * Abstract logging interface for observability.
 * Implementations can use Winston, Pino, console, or any logging backend.
 */

/**
 * Log levels
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Log metadata
 */
export type LogMeta = Record<string, unknown>;

/**
 * Logger interface
 */
export interface ILogger {
  debug(message: string, meta?: LogMeta): void;
  info(message: string, meta?: LogMeta): void;
  warn(message: string, meta?: LogMeta): void;
  error(message: string, meta?: LogMeta): void;
}

/**
 * Console logger implementation
 * Simple logger that outputs to console with structured format
 */
export class ConsoleLogger implements ILogger {
  private serviceName: string;
  private minLevel: LogLevel;
  
  private static LEVEL_PRIORITY: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  constructor(options?: { serviceName?: string; minLevel?: LogLevel }) {
    this.serviceName = options?.serviceName || 'deluthium-adapter';
    this.minLevel = options?.minLevel || 'info';
  }

  private shouldLog(level: LogLevel): boolean {
    return ConsoleLogger.LEVEL_PRIORITY[level] >= ConsoleLogger.LEVEL_PRIORITY[this.minLevel];
  }

  private formatMessage(level: LogLevel, message: string, meta?: LogMeta): string {
    const timestamp = new Date().toISOString();
    const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] [${this.serviceName}] ${message}${metaStr}`;
  }

  debug(message: string, meta?: LogMeta): void {
    if (this.shouldLog('debug')) {
      console.debug(this.formatMessage('debug', message, meta));
    }
  }

  info(message: string, meta?: LogMeta): void {
    if (this.shouldLog('info')) {
      console.info(this.formatMessage('info', message, meta));
    }
  }

  warn(message: string, meta?: LogMeta): void {
    if (this.shouldLog('warn')) {
      console.warn(this.formatMessage('warn', message, meta));
    }
  }

  error(message: string, meta?: LogMeta): void {
    if (this.shouldLog('error')) {
      console.error(this.formatMessage('error', message, meta));
    }
  }
}

/**
 * No-op logger (for testing or when logging is disabled)
 */
export class NullLogger implements ILogger {
  debug(): void {}
  info(): void {}
  warn(): void {}
  error(): void {}
}

/**
 * Create a child logger with additional context
 */
export function createChildLogger(parent: ILogger, context: LogMeta): ILogger {
  return {
    debug: (msg, meta) => parent.debug(msg, { ...context, ...meta }),
    info: (msg, meta) => parent.info(msg, { ...context, ...meta }),
    warn: (msg, meta) => parent.warn(msg, { ...context, ...meta }),
    error: (msg, meta) => parent.error(msg, { ...context, ...meta }),
  };
}

/**
 * Default logger instance
 */
let defaultLogger: ILogger = new ConsoleLogger();

/**
 * Get default logger
 */
export function getLogger(): ILogger {
  return defaultLogger;
}

/**
 * Set default logger
 */
export function setLogger(logger: ILogger): void {
  defaultLogger = logger;
}
