import type { SupportedAlgorithm, SupportedKdf } from '../types/crypto';

export const CRYPTO_CONSTANTS = {
  PAYLOAD_VERSION: 1 as const,
  ALGORITHM: 'AES-256-GCM' as SupportedAlgorithm,
  WEB_CRYPTO_CIPHER: 'AES-GCM' as const,
  KDF: 'PBKDF2-SHA256' as SupportedKdf,
  KDF_HASH: 'SHA-256' as const,
  KEY_LENGTH_BITS: 256,
  SALT_LENGTH_BYTES: 16, // 128-bit minimum random salt
  IV_LENGTH_BYTES: 12, // 96-bit standard NIST SP 800-38D IV for GCM
  GCM_TAG_LENGTH_BITS: 128, // 16-byte authentication tag
  GCM_TAG_LENGTH_BYTES: 16,
  MIN_PBKDF2_ITERATIONS: 100_000,
  DEFAULT_PBKDF2_ITERATIONS: 250_000,
  MAX_PBKDF2_ITERATIONS: 2_000_000,
  QR_SAFE_MAX_BYTES: 2800,
  QR_RECOMMENDED_MAX_BYTES: 1400,
} as const;

export interface IterationPreset {
  value: number;
  label: string;
  description: string;
}

export const PBKDF2_ITERATION_PRESETS: IterationPreset[] = [
  {
    value: 100_000,
    label: '100.000 vòng (Nhanh)',
    description: 'Phù hợp thiết bị di động cấu hình thấp, thời gian xử lý ngắn.',
  },
  {
    value: 250_000,
    label: '250.000 vòng (Tiêu chuẩn)',
    description: 'Cân bằng tốt giữa tốc độ trình duyệt và khả năng chống dò mật khẩu.',
  },
  {
    value: 600_000,
    label: '600.000 vòng (Khuyến nghị OWASP)',
    description: 'Độ an toàn cao nhất theo khuyến nghị OWASP PBKDF2-HMAC-SHA256.',
  },
];
