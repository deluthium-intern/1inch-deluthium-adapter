/**
 * 1inch Deluthium Adapter
 * 
 * TypeScript adapter for converting Deluthium RFQ API responses
 * to 1inch Limit Order Protocol V4 format.
 * 
 * @packageDocumentation
 */

// Main adapter
export { DeluthiumAdapter, createDeluthiumAdapter } from './DeluthiumAdapter';

// Types
export {
  DeluthiumQuote,
  OneInchOrderV4,
  OneInchRfqOrder,
  SignedOneInchOrder,
  AdapterConfig,
  ISigner,
  ChainConfig,
  ValidationError as ValidationErrorType,
  NonceInfo,
  ORDER_TYPES
} from './types';

// Error classes
export {
  AdapterError,
  ValidationError,
  UnsupportedChainError,
  ConfigurationError,
  SignatureError,
  APIError,
  AuthenticationError,
  RateLimitError,
  TimeoutError,
  QuoteExpiredError,
  isAdapterError,
  isRetryableError
} from './errors';

// Logger
export {
  ILogger,
  LogLevel,
  LogMeta,
  ConsoleLogger,
  NullLogger,
  createChildLogger,
  getLogger,
  setLogger
} from './logger';

// API Client
export {
  DeluthiumAPIClient,
  APIClientConfig,
  TokenProvider,
  IndicativeQuoteRequest,
  IndicativeQuoteResponse,
  ListingPair
} from './api-client';

// Address utilities
export {
  normalizeAddress,
  isValidAddress,
  isNativeTokenAddress,
  addressEquals,
  extractAddressBytes,
  formatAddress,
  normalizeAddresses
} from './address';

// MakerTraits encoder
export { MakerTraits } from './MakerTraits';

// Nonce management
export {
  NonceManager,
  getDefaultNonceManager,
  resetDefaultNonceManager
} from './NonceManager';

// Validation
export {
  validateDeluthiumQuote,
  validateOneInchOrder,
  assertValidDeluthiumQuote,
  assertValidOneInchOrder,
  isValidAddress,
  isNativeToken,
  calculateSlippage,
  isSlippageAcceptable,
  ValidationResult
} from './validation';

// Constants
export {
  ChainId,
  ONEINCH_ROUTER_V6,
  ONEINCH_ROUTER_V6_ZKSYNC,
  DELUTHIUM_RFQ_MANAGERS,
  WRAPPED_NATIVE_TOKENS,
  NATIVE_SYMBOLS,
  ZERO_ADDRESS,
  NATIVE_TOKEN_ADDRESS,
  CHAIN_CONFIGS,
  getChainConfig,
  getOneInchRouter,
  getWrappedNativeToken,
  getOneInchDomain,
  UINT_40_MAX,
  UINT_80_MAX,
  UINT_160_MAX,
  DEFAULTS
} from './constants';

// Signers
export {
  ISigner as ISignerInterface,
  isSigner,
  PrivateKeySigner,
  createRandomSigner,
  KmsSigner,
  KmsSignerConfig
} from './signer';

// Utilities
export {
  generateSalt,
  generateSaltWithExtension,
  computeOrderHash,
  bigintToHex,
  hexToBigint,
  currentTimestamp,
  calculateDeadline,
  isExpired,
  formatAmount,
  parseAmount,
  normalizeAddress,
  sleep,
  retry,
  deepClone,
  compactSignature
} from './utils';
