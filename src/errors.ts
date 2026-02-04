/**
 * Custom Error Classes
 * 
 * Hierarchical error types for programmatic error handling.
 * Each error has a unique code for client-side handling.
 */

/**
 * Base adapter error class
 */
export class AdapterError extends Error {
  public readonly code: string;
  public readonly timestamp: Date;

  constructor(message: string, code: string) {
    super(message);
    this.name = 'AdapterError';
    this.code = code;
    this.timestamp = new Date();
    
    // Maintains proper stack trace for where error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      timestamp: this.timestamp.toISOString(),
    };
  }
}

/**
 * Validation error - invalid inputs
 */
export class ValidationError extends AdapterError {
  public readonly field?: string;
  public readonly value?: string;

  constructor(message: string, field?: string, value?: string) {
    super(message, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
    this.field = field;
    this.value = value;
  }

  toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      field: this.field,
      value: this.value,
    };
  }
}

/**
 * Unsupported chain error
 */
export class UnsupportedChainError extends AdapterError {
  public readonly chainId: number;

  constructor(chainId: number) {
    super(`Unsupported chain ID: ${chainId}`, 'UNSUPPORTED_CHAIN');
    this.name = 'UnsupportedChainError';
    this.chainId = chainId;
  }
}

/**
 * Configuration error
 */
export class ConfigurationError extends AdapterError {
  constructor(message: string) {
    super(message, 'CONFIGURATION_ERROR');
    this.name = 'ConfigurationError';
  }
}

/**
 * Signature error
 */
export class SignatureError extends AdapterError {
  constructor(message: string) {
    super(message, 'SIGNATURE_ERROR');
    this.name = 'SignatureError';
  }
}

/**
 * API error - external service failures
 */
export class APIError extends AdapterError {
  public readonly httpStatus?: number;
  public readonly apiCode?: string | number;
  public readonly endpoint?: string;

  constructor(
    message: string,
    options?: {
      httpStatus?: number;
      apiCode?: string | number;
      endpoint?: string;
    }
  ) {
    super(message, 'API_ERROR');
    this.name = 'APIError';
    this.httpStatus = options?.httpStatus;
    this.apiCode = options?.apiCode;
    this.endpoint = options?.endpoint;
  }

  /**
   * Check if error is retryable (5xx errors, timeouts)
   */
  isRetryable(): boolean {
    if (this.httpStatus === undefined) return false;
    return this.httpStatus >= 500 || this.httpStatus === 429;
  }

  toJSON(): Record<string, unknown> {
    return {
      ...super.toJSON(),
      httpStatus: this.httpStatus,
      apiCode: this.apiCode,
      endpoint: this.endpoint,
    };
  }
}

/**
 * Authentication error - JWT/token issues
 */
export class AuthenticationError extends APIError {
  constructor(message: string = 'Authentication failed') {
    super(message, { httpStatus: 401 });
    this.name = 'AuthenticationError';
    this.code = 'AUTHENTICATION_ERROR';
  }
}

/**
 * Rate limit error
 */
export class RateLimitError extends APIError {
  public readonly retryAfterSeconds?: number;

  constructor(retryAfterSeconds?: number) {
    super('Rate limit exceeded', { httpStatus: 429 });
    this.name = 'RateLimitError';
    this.code = 'RATE_LIMIT_ERROR';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Timeout error
 */
export class TimeoutError extends AdapterError {
  public readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`, 'TIMEOUT_ERROR');
    this.name = 'TimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Quote expired error
 */
export class QuoteExpiredError extends ValidationError {
  public readonly deadline: number;
  public readonly currentTime: number;

  constructor(deadline: number) {
    const currentTime = Math.floor(Date.now() / 1000);
    super(`Quote expired at ${deadline}, current time is ${currentTime}`, 'deadline');
    this.name = 'QuoteExpiredError';
    this.code = 'QUOTE_EXPIRED';
    this.deadline = deadline;
    this.currentTime = currentTime;
  }
}

/**
 * Type guard for AdapterError
 */
export function isAdapterError(error: unknown): error is AdapterError {
  return error instanceof AdapterError;
}

/**
 * Type guard for retryable errors
 */
export function isRetryableError(error: unknown): boolean {
  if (error instanceof APIError) {
    return error.isRetryable();
  }
  if (error instanceof TimeoutError) {
    return true;
  }
  return false;
}
