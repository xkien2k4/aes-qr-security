import { CRYPTO_CONSTANTS } from './constants';
import type { EncryptedPayloadV1, ParsedPayloadValidation } from '../types/crypto';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });

export function utf8ToBytes(text: string): Uint8Array {
  return textEncoder.encode(text);
}

export function bytesToUtf8(bytes: Uint8Array): string {
  return textDecoder.decode(bytes);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x4000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToBytes(base64: string): Uint8Array {
  if (typeof base64 !== 'string' || base64.trim().length === 0) {
    throw new Error('Chuỗi Base64 rỗng hoặc không hợp lệ.');
  }
  const normalized = base64.replace(/\s+/g, '');
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function serializePayload(payload: EncryptedPayloadV1): string {
  return JSON.stringify(payload);
}

/**
 * Strictly parses and validates a serialized encrypted QR payload.
 * Rejects malformed JSON, unsupported versions/algorithms, invalid Salt/IV lengths, or truncated ciphertext.
 */
export function parseAndValidatePayload(rawText: string): ParsedPayloadValidation {
  if (!rawText || typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      valid: false,
      error: 'Không tìm thấy dữ liệu trong mã QR.',
    };
  }

  if (rawText.length > 500_000) {
    return {
      valid: false,
      error: 'Dữ liệu đầu vào vượt quá giới hạn kích thước cho phép.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText.trim());
  } catch {
    return {
      valid: false,
      error: 'Mã QR không chứa gói dữ liệu JSON hợp lệ của AES QR SECURITY.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      error: 'Cấu trúc dữ liệu QR không đúng định dạng đối tượng bảo mật.',
    };
  }

  const candidate = parsed as Record<string, unknown>;

  if (candidate.v !== CRYPTO_CONSTANTS.PAYLOAD_VERSION) {
    return {
      valid: false,
      error: `Phiên bản định dạng không được hỗ trợ (nhận được: ${String(candidate.v ?? 'không xác định')}).`,
    };
  }

  if (candidate.alg !== CRYPTO_CONSTANTS.ALGORITHM) {
    return {
      valid: false,
      error: `Thuật toán không được hỗ trợ (chỉ chấp nhận ${CRYPTO_CONSTANTS.ALGORITHM}).`,
    };
  }

  if (candidate.kdf !== CRYPTO_CONSTANTS.KDF) {
    return {
      valid: false,
      error: `Cơ chế dẫn xuất khóa không hợp lệ (yêu cầu ${CRYPTO_CONSTANTS.KDF}).`,
    };
  }

  if (
    typeof candidate.iter !== 'number' ||
    !Number.isInteger(candidate.iter) ||
    candidate.iter < CRYPTO_CONSTANTS.MIN_PBKDF2_ITERATIONS ||
    candidate.iter > CRYPTO_CONSTANTS.MAX_PBKDF2_ITERATIONS
  ) {
    return {
      valid: false,
      error: `Số vòng lặp PBKDF2 không hợp lệ (phải nằm trong khoảng ${CRYPTO_CONSTANTS.MIN_PBKDF2_ITERATIONS.toLocaleString('vi-VN')} – ${CRYPTO_CONSTANTS.MAX_PBKDF2_ITERATIONS.toLocaleString('vi-VN')}).`,
    };
  }

  if (
    typeof candidate.salt !== 'string' ||
    typeof candidate.iv !== 'string' ||
    typeof candidate.ct !== 'string'
  ) {
    return {
      valid: false,
      error: 'Thiếu trường bắt buộc (salt, iv hoặc ciphertext) trong dữ liệu QR.',
    };
  }

  let saltBytes: Uint8Array;
  let ivBytes: Uint8Array;
  let ciphertextBytes: Uint8Array;

  try {
    saltBytes = base64ToBytes(candidate.salt);
    ivBytes = base64ToBytes(candidate.iv);
    ciphertextBytes = base64ToBytes(candidate.ct);
  } catch {
    return {
      valid: false,
      error: 'Dữ liệu Base64 trong mã QR bị hỏng hoặc không thể giải mã.',
    };
  }

  if (saltBytes.length < CRYPTO_CONSTANTS.SALT_LENGTH_BYTES) {
    return {
      valid: false,
      error: `Độ dài Salt không đạt chuẩn bảo mật tối thiểu 128 bit (chỉ có ${saltBytes.length * 8} bit).`,
    };
  }

  if (ivBytes.length !== CRYPTO_CONSTANTS.IV_LENGTH_BYTES) {
    return {
      valid: false,
      error: `Độ dài IV không đúng chuẩn 96 bit của AES-GCM (nhận được ${ivBytes.length * 8} bit).`,
    };
  }

  // AES-GCM ciphertext always includes the 16-byte authentication tag
  if (ciphertextBytes.length < CRYPTO_CONSTANTS.GCM_TAG_LENGTH_BYTES) {
    return {
      valid: false,
      error: 'Dữ liệu mã hóa bị thiếu thẻ xác thực GCM Authentication Tag (tối thiểu 128 bit).',
    };
  }

  const payload: EncryptedPayloadV1 = {
    v: 1,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: candidate.iter,
    salt: candidate.salt,
    iv: candidate.iv,
    ct: candidate.ct,
  };

  return {
    valid: true,
    payload,
    details: {
      saltBytes: saltBytes.length,
      ivBytes: ivBytes.length,
      ciphertextBytes: ciphertextBytes.length,
      payloadBytes: utf8ToBytes(rawText.trim()).length,
    },
  };
}
