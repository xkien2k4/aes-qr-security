import { CRYPTO_CONSTANTS } from './constants';
import { bytesToBase64, bytesToHex, serializePayload, utf8ToBytes } from './encoding';
import { assertWebCryptoAvailable, deriveAes256Key, generateRandomBytes } from './keyDerivation';
import type { EncryptedPayloadV1, EncryptionOptions, EncryptionResult } from '../types/crypto';

/**
 * Encrypts a UTF-8 plaintext message using AES-256-GCM with PBKDF2-HMAC-SHA256.
 * Generates a fresh 128-bit random Salt and 96-bit random IV on every invocation.
 */
export async function encryptMessage(
  plaintext: string,
  options: EncryptionOptions
): Promise<EncryptionResult> {
  const startTime = performance.now();

  if (typeof plaintext !== 'string' || plaintext.trim().length === 0) {
    throw new Error('Vui lòng nhập thông điệp cần mã hóa.');
  }

  if (!options.password || options.password.length === 0) {
    throw new Error('Vui lòng nhập mật khẩu bí mật.');
  }

  const iterations = options.iterations ?? CRYPTO_CONSTANTS.DEFAULT_PBKDF2_ITERATIONS;
  if (
    !Number.isInteger(iterations) ||
    iterations < CRYPTO_CONSTANTS.MIN_PBKDF2_ITERATIONS ||
    iterations > CRYPTO_CONSTANTS.MAX_PBKDF2_ITERATIONS
  ) {
    throw new Error(
      `Số vòng lặp PBKDF2 phải từ ${CRYPTO_CONSTANTS.MIN_PBKDF2_ITERATIONS.toLocaleString('vi-VN')} đến ${CRYPTO_CONSTANTS.MAX_PBKDF2_ITERATIONS.toLocaleString('vi-VN')}.`
    );
  }

  const subtle = assertWebCryptoAvailable();

  // 1. Fresh random 128-bit Salt and 96-bit IV for every encryption call
  const salt = generateRandomBytes(CRYPTO_CONSTANTS.SALT_LENGTH_BYTES);
  const iv = generateRandomBytes(CRYPTO_CONSTANTS.IV_LENGTH_BYTES);

  // 2. Derive AES-256 key via PBKDF2-HMAC-SHA256
  const aesKey = await deriveAes256Key(options.password, salt, iterations, 'encrypt');

  // 3. Encode UTF-8 plaintext and encrypt with AES-256-GCM (128-bit auth tag)
  const plaintextBytes = utf8ToBytes(plaintext);
  const plaintextBuffer = plaintextBytes.buffer.slice(
    plaintextBytes.byteOffset,
    plaintextBytes.byteOffset + plaintextBytes.byteLength
  ) as ArrayBuffer;

  const ciphertextBuffer = await subtle.encrypt(
    {
      name: CRYPTO_CONSTANTS.WEB_CRYPTO_CIPHER,
      iv,
      tagLength: CRYPTO_CONSTANTS.GCM_TAG_LENGTH_BITS,
    },
    aesKey,
    plaintextBuffer
  );

  const ciphertextBytes = new Uint8Array(ciphertextBuffer);

  // 4. Package versioned payload envelope
  const payload: EncryptedPayloadV1 = {
    v: CRYPTO_CONSTANTS.PAYLOAD_VERSION,
    alg: CRYPTO_CONSTANTS.ALGORITHM,
    kdf: CRYPTO_CONSTANTS.KDF,
    iter: iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(ciphertextBytes),
  };

  const serializedPayload = serializePayload(payload);
  const payloadBytes = utf8ToBytes(serializedPayload).length;
  const durationMs = Math.max(1, Math.round(performance.now() - startTime));

  return {
    serializedPayload,
    payload,
    metadata: {
      saltHex: bytesToHex(salt),
      ivHex: bytesToHex(iv),
      saltBits: salt.length * 8,
      ivBits: iv.length * 8,
      keyBits: CRYPTO_CONSTANTS.KEY_LENGTH_BITS,
      authTagBits: CRYPTO_CONSTANTS.GCM_TAG_LENGTH_BITS,
      plaintextBytes: plaintextBytes.length,
      ciphertextBytes: ciphertextBytes.length,
      payloadBytes,
      iterations,
      durationMs,
    },
  };
}
