import { CRYPTO_CONSTANTS } from './constants';
import { base64ToBytes, bytesToUtf8, parseAndValidatePayload } from './encoding';
import { assertWebCryptoAvailable, deriveAes256Key } from './keyDerivation';
import type { DecryptionResult } from '../types/crypto';

export class DecryptionError extends Error {
  public readonly code: 'INVALID_PAYLOAD' | 'MISSING_PASSWORD' | 'AUTH_FAILED' | 'CRYPTO_UNAVAILABLE';

  constructor(
    code: 'INVALID_PAYLOAD' | 'MISSING_PASSWORD' | 'AUTH_FAILED' | 'CRYPTO_UNAVAILABLE',
    message: string
  ) {
    super(message);
    this.name = 'DecryptionError';
    this.code = code;
  }
}

/**
 * Parses, validates, derives the AES-256 key, authenticates the GCM tag,
 * and decrypts a versioned QR encrypted payload.
 * Never reveals any plaintext unless GCM authentication succeeds.
 */
export async function decryptMessage(
  serializedPayload: string,
  password: string
): Promise<DecryptionResult> {
  const startTime = performance.now();

  if (!password || password.length === 0) {
    throw new DecryptionError('MISSING_PASSWORD', 'Vui lòng nhập mật khẩu bí mật để giải mã.');
  }

  // 1. Validate structure, version, algorithm, Salt >= 128-bit, IV === 96-bit
  const validation = parseAndValidatePayload(serializedPayload);
  if (!validation.valid || !validation.payload) {
    throw new DecryptionError(
      'INVALID_PAYLOAD',
      validation.error ?? 'Cấu trúc dữ liệu mã hóa không hợp lệ.'
    );
  }

  let subtle: SubtleCrypto;
  try {
    subtle = assertWebCryptoAvailable();
  } catch (err) {
    throw new DecryptionError(
      'CRYPTO_UNAVAILABLE',
      err instanceof Error ? err.message : 'Web Crypto API không khả dụng.'
    );
  }

  const { payload } = validation;

  const saltRaw = base64ToBytes(payload.salt);
  const salt = new Uint8Array(new ArrayBuffer(saltRaw.length));
  salt.set(saltRaw);

  const ivRaw = base64ToBytes(payload.iv);
  const iv = new Uint8Array(new ArrayBuffer(ivRaw.length));
  iv.set(ivRaw);

  const ctRaw = base64ToBytes(payload.ct);
  const ciphertext = new Uint8Array(new ArrayBuffer(ctRaw.length));
  ciphertext.set(ctRaw);

  // 2. Re-derive AES-256 key from password + stored Salt + iterations
  const aesKey = await deriveAes256Key(password, salt, payload.iter, 'decrypt');

  // 3. Decrypt AND verify 128-bit GCM Authentication Tag atomically
  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await subtle.decrypt(
      {
        name: CRYPTO_CONSTANTS.WEB_CRYPTO_CIPHER,
        iv,
        tagLength: CRYPTO_CONSTANTS.GCM_TAG_LENGTH_BITS,
      },
      aesKey,
      ciphertext
    );
  } catch {
    throw new DecryptionError(
      'AUTH_FAILED',
      'Giải mã thất bại: Mật khẩu không chính xác hoặc dữ liệu trong mã QR đã bị chỉnh sửa (xác thực GCM Tag không khớp).'
    );
  }

  let plaintext: string;
  try {
    plaintext = bytesToUtf8(new Uint8Array(decryptedBuffer));
  } catch {
    throw new DecryptionError(
      'AUTH_FAILED',
      'Dữ liệu giải mã không phải chuỗi UTF-8 hợp lệ.'
    );
  }

  const durationMs = Math.max(1, Math.round(performance.now() - startTime));

  return {
    plaintext,
    payload,
    durationMs,
    integrityVerified: true,
  };
}
