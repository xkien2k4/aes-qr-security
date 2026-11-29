import { CRYPTO_CONSTANTS } from './constants';
import { utf8ToBytes } from './encoding';

/**
 * Verifies Web Crypto API availability in the current browser context.
 */
export function assertWebCryptoAvailable(): SubtleCrypto {
  if (typeof window === 'undefined' || !window.crypto || !window.crypto.subtle) {
    throw new Error(
      'Trình duyệt không hỗ trợ Web Crypto API hoặc trang không chạy trong ngữ cảnh bảo mật (HTTPS/localhost).'
    );
  }
  return window.crypto.subtle;
}

/**
 * Generates cryptographically secure random bytes using CSPRNG.
 */
export function generateRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  if (typeof window === 'undefined' || !window.crypto) {
    throw new Error('Không thể truy cập bộ sinh số ngẫu nhiên mật mã (CSPRNG).');
  }
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  window.crypto.getRandomValues(bytes);
  return bytes;
}

/**
 * Derives a non-extractable 256-bit AES-GCM CryptoKey from a user password
 * using PBKDF2-HMAC-SHA256 with a random salt and configurable iteration count.
 * Never uses the raw password directly as an AES key.
 */
export async function deriveAes256Key(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
  usage: 'encrypt' | 'decrypt'
): Promise<CryptoKey> {
  const subtle = assertWebCryptoAvailable();

  if (!password || password.length === 0) {
    throw new Error('Mật khẩu bí mật không được để trống.');
  }

  const passwordBytes = utf8ToBytes(password);
  const passwordBuffer = passwordBytes.buffer.slice(
    passwordBytes.byteOffset,
    passwordBytes.byteOffset + passwordBytes.byteLength
  ) as ArrayBuffer;

  const baseKey = await subtle.importKey(
    'raw',
    passwordBuffer,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: CRYPTO_CONSTANTS.KDF_HASH,
    },
    baseKey,
    {
      name: CRYPTO_CONSTANTS.WEB_CRYPTO_CIPHER,
      length: CRYPTO_CONSTANTS.KEY_LENGTH_BITS,
    },
    false,
    [usage]
  );
}
