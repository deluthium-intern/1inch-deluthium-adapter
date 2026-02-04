/**
 * Deluthium API Client
 * 
 * Production-ready HTTP client with:
 * - Token provider pattern (no stored JWT)
 * - Retry logic with exponential backoff
 * - Structured logging
 * - Proper HTTP status handling
 * - Request timeout
 */

import {
  APIError,
  AuthenticationError,
  RateLimitError,
  TimeoutError,
} from './errors';
import { ILogger, getLogger } from './logger';

/**
 * Token provider - function that returns a fresh JWT token
 */
export type TokenProvider = () => Promise<string>;

/**
 * API client configuration
 */
export interface APIClientConfig {
  /** Base URL for Deluthium API */
  baseUrl?: string;
  
  /** JWT token or token provider function */
  tokenProvider: string | TokenProvider;
  
  /** Request timeout in milliseconds (default: 10000) */
  timeoutMs?: number;
  
  /** Maximum retry attempts (default: 3) */
  maxRetries?: number;
  
  /** Base delay for exponential backoff in ms (default: 1000) */
  retryDelayMs?: number;
  
  /** Logger instance */
  logger?: ILogger;
}

/**
 * Indicative quote request
 */
export interface IndicativeQuoteRequest {
  src_chain_id: number;
  dst_chain_id: number;
  token_in: string;
  token_out: string;
  amount_in: string;
}

/**
 * Indicative quote response
 */
export interface IndicativeQuoteResponse {
  amount_out: string;
  price?: string;
}

/**
 * Listing pair info
 */
export interface ListingPair {
  baseToken: {
    address: string;
    decimals: number;
    symbol: string;
  };
  quoteToken: {
    address: string;
    decimals: number;
    symbol: string;
  };
}

/**
 * API response wrapper
 */
interface APIResponse<T> {
  code: number | string;
  message?: string;
  data?: T;
}

const DEFAULT_BASE_URL = 'https://rfq-api.deluthium.ai';
const DEFAULT_TIMEOUT_MS = 10000;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_DELAY_MS = 1000;

/**
 * Deluthium API Client
 */
export class DeluthiumAPIClient {
  private baseUrl: string;
  private getToken: TokenProvider;
  private timeoutMs: number;
  private maxRetries: number;
  private retryDelayMs: number;
  private logger: ILogger;

  constructor(config: APIClientConfig) {
    this.baseUrl = config.baseUrl || DEFAULT_BASE_URL;
    this.timeoutMs = config.timeoutMs || DEFAULT_TIMEOUT_MS;
    this.maxRetries = config.maxRetries || DEFAULT_MAX_RETRIES;
    this.retryDelayMs = config.retryDelayMs || DEFAULT_RETRY_DELAY_MS;
    this.logger = config.logger || getLogger();

    // Set up token provider
    if (typeof config.tokenProvider === 'string') {
      const staticToken = config.tokenProvider;
      this.getToken = async () => staticToken;
    } else {
      this.getToken = config.tokenProvider;
    }
  }

  /**
   * Make HTTP request with retry logic
   */
  private async request<T>(
    method: string,
    endpoint: string,
    body?: object
  ): Promise<T> {
    const requestId = this.generateRequestId();
    const url = `${this.baseUrl}${endpoint}`;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      const startTime = Date.now();

      try {
        this.logger.debug('API request', {
          requestId,
          method,
          endpoint,
          attempt,
        });

        // Get fresh token for each request
        const token = await this.getToken();

        // Create abort controller for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

        const response = await fetch(url, {
          method,
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        const latencyMs = Date.now() - startTime;

        // Handle HTTP status codes
        if (!response.ok) {
          await this.handleHttpError(response, endpoint, requestId, attempt);
          continue; // Retry if handleHttpError didn't throw
        }

        // Check content type
        const contentType = response.headers.get('content-type');
        if (!contentType?.includes('application/json')) {
          throw new APIError('Unexpected response format (not JSON)', {
            httpStatus: response.status,
            endpoint,
          });
        }

        const data: APIResponse<T> = await response.json();

        // Check business logic code
        if (data.code !== 10000 && data.code !== '10000') {
          throw new APIError(
            data.message || `API error code: ${data.code}`,
            {
              httpStatus: response.status,
              apiCode: data.code,
              endpoint,
            }
          );
        }

        this.logger.info('API response', {
          requestId,
          status: response.status,
          latencyMs,
        });

        return data.data as T;

      } catch (error) {
        const latencyMs = Date.now() - startTime;

        // Handle abort (timeout)
        if (error instanceof Error && error.name === 'AbortError') {
          this.logger.warn('Request timeout', { requestId, timeoutMs: this.timeoutMs });
          
          if (attempt === this.maxRetries) {
            throw new TimeoutError(this.timeoutMs);
          }
          
          await this.sleep(this.calculateBackoff(attempt));
          continue;
        }

        // Handle retryable errors
        if (this.isRetryable(error) && attempt < this.maxRetries) {
          this.logger.warn('Retryable error, retrying', {
            requestId,
            attempt,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
          
          await this.sleep(this.calculateBackoff(attempt));
          continue;
        }

        // Log and re-throw non-retryable errors
        this.logger.error('API error', {
          requestId,
          latencyMs,
          error: error instanceof Error ? error.message : 'Unknown error',
        });

        throw error;
      }
    }

    // Should not reach here
    throw new APIError('Max retries exceeded', { endpoint });
  }

  /**
   * Handle HTTP error responses
   */
  private async handleHttpError(
    response: Response,
    endpoint: string,
    requestId: string,
    attempt: number
  ): Promise<void> {
    const status = response.status;

    if (status === 401) {
      this.logger.error('Authentication failed', { requestId, status });
      throw new AuthenticationError('JWT token expired or invalid');
    }

    if (status === 429) {
      const retryAfter = parseInt(response.headers.get('Retry-After') || '1');
      this.logger.warn('Rate limited', { requestId, retryAfter });
      
      if (attempt < this.maxRetries) {
        await this.sleep(retryAfter * 1000);
        return; // Retry
      }
      
      throw new RateLimitError(retryAfter);
    }

    if (status >= 500) {
      this.logger.warn('Server error', { requestId, status });
      
      if (attempt < this.maxRetries) {
        await this.sleep(this.calculateBackoff(attempt));
        return; // Retry
      }
      
      throw new APIError(`Server error: ${status}`, { httpStatus: status, endpoint });
    }

    // Non-retryable client errors
    let errorMessage = `HTTP error: ${status}`;
    try {
      const errorBody = await response.json();
      errorMessage = errorBody.message || errorMessage;
    } catch {
      // Ignore JSON parse errors
    }

    throw new APIError(errorMessage, { httpStatus: status, endpoint });
  }

  /**
   * Check if error is retryable
   */
  private isRetryable(error: unknown): boolean {
    if (error instanceof RateLimitError) return true;
    if (error instanceof TimeoutError) return true;
    if (error instanceof APIError && error.httpStatus && error.httpStatus >= 500) return true;
    return false;
  }

  /**
   * Calculate exponential backoff delay
   */
  private calculateBackoff(attempt: number): number {
    return this.retryDelayMs * Math.pow(2, attempt - 1);
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // ==================== Public API Methods ====================

  /**
   * Get listing pairs for a chain
   */
  async getListingPairs(chainId: number): Promise<ListingPair[]> {
    const response = await this.request<{ pairs: ListingPair[] }>(
      'GET',
      `/api/v1/listing-pairs?chain_id=${chainId}`
    );
    return response?.pairs || [];
  }

  /**
   * Get indicative quote
   */
  async getIndicativeQuote(request: IndicativeQuoteRequest): Promise<IndicativeQuoteResponse> {
    return this.request<IndicativeQuoteResponse>(
      'POST',
      '/api/v1/indicative-quote',
      request
    );
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.request<void>('GET', '/health');
      return true;
    } catch {
      return false;
    }
  }
}
