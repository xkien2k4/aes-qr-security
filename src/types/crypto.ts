export type SupportedAlgorithm = 'AES-256-GCM';
export type SupportedKdf = 'PBKDF2-SHA256';

/**
 * Versioned encrypted payload embedded inside the QR code.
 * Supports future upgrades via the `v` field.
 */
export interface EncryptedPayloadV1 {
  /** Schema version (currently 1) */
  v: 1;
  /** Symmetric authenticated encryption algorithm */
  alg: SupportedAlgorithm;
  /** Key derivation function */
  kdf: SupportedKdf;
  /** Number of PBKDF2 iterations */
  iter: number;
  /** Base64-encoded random Salt (>= 128 bits / 16 bytes) */
  salt: string;
  /** Base64-encoded random IV (96 bits / 12 bytes) */
  iv: string;
  /** Base64-encoded AES-GCM ciphertext + 128-bit authentication tag */
  ct: string;
}

export interface EncryptionOptions {
  /** Secret password provided by the user (never stored) */
  password: string;
  /** Number of PBKDF2-HMAC-SHA256 iterations */
  iterations?: number;
}

export interface EncryptionResult {
  /** Compact JSON serialized payload ready for QR encoding */
  serializedPayload: string;
  /** Structured envelope object */
  payload: EncryptedPayloadV1;
  /** Metadata for cryptographic inspection (contains no secrets/plaintext) */
  metadata: {
    saltHex: string;
    ivHex: string;
    saltBits: number;
    ivBits: number;
    keyBits: number;
    authTagBits: number;
    plaintextBytes: number;
    ciphertextBytes: number;
    payloadBytes: number;
    iterations: number;
    durationMs: number;
  };
}

export interface DecryptionResult {
  /** Recovered UTF-8 plaintext message */
  plaintext: string;
  /** Parsed payload metadata */
  payload: EncryptedPayloadV1;
  /** Execution time in milliseconds */
  durationMs: number;
  /** Verified integrity via AES-GCM 128-bit authentication tag */
  integrityVerified: boolean;
}

export interface ParsedPayloadValidation {
  valid: boolean;
  payload?: EncryptedPayloadV1;
  error?: string;
  details?: {
    saltBytes: number;
    ivBytes: number;
    ciphertextBytes: number;
    payloadBytes: number;
  };
}

export type HistoryOperation = 'encrypt' | 'decrypt';
export type HistoryStatus = 'success' | 'error';

/**
 * Stored in LocalStorage.
 * STRICT PRIVACY: Never contains password, derived key, or plaintext message.
 */
export interface HistoryRecord {
  id: string;
  title: string;
  createdAt: string;
  operation: HistoryOperation;
  status: HistoryStatus;
  algorithm: SupportedAlgorithm;
  kdf: SupportedKdf;
  iterations: number;
  payloadBytes: number;
  note?: string;
}

export interface PipelineTelemetry {
  activeStage: number;
  mode: 'idle' | 'encrypt' | 'decrypt';
  plaintextBytes?: number;
  saltHex?: string;
  ivHex?: string;
  iterations?: number;
  ciphertextBytes?: number;
  payloadBytes?: number;
  qrGenerated?: boolean;
  verified?: boolean;
  durationMs?: number;
}

export interface TestCaseResult {
  id: number;
  name: string;
  description: string;
  status: 'idle' | 'running' | 'passed' | 'failed';
  durationMs?: number;
  detail?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
