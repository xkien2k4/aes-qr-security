import QRCode from 'qrcode';
import { CRYPTO_CONSTANTS } from '../crypto/constants';
import { utf8ToBytes } from '../crypto/encoding';

export interface QrGenerationResult {
  dataUrl: string;
  errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
  payloadBytes: number;
  width: number;
}

/**
 * Generates a high-contrast PNG Data URL QR code for an encrypted payload string.
 * Automatically selects error correction level based on payload length so both
 * short and long encrypted messages remain cleanly scannable.
 */
export async function generateQrDataUrl(serializedPayload: string): Promise<QrGenerationResult> {
  const payloadBytes = utf8ToBytes(serializedPayload).length;

  if (payloadBytes > CRYPTO_CONSTANTS.QR_SAFE_MAX_BYTES) {
    throw new Error(
      `Dung lượng dữ liệu mã hóa (${payloadBytes.toLocaleString('vi-VN')} byte) vượt quá giới hạn an toàn của một mã QR chuẩn (${CRYPTO_CONSTANTS.QR_SAFE_MAX_BYTES.toLocaleString('vi-VN')} byte). Bạn vẫn có thể sao chép chuỗi mã hóa hoặc rút gọn nội dung thông điệp.`
    );
  }

  const errorCorrectionLevel: 'L' | 'M' =
    payloadBytes <= CRYPTO_CONSTANTS.QR_RECOMMENDED_MAX_BYTES ? 'M' : 'L';
  const width = payloadBytes > 1000 ? 440 : 360;

  const dataUrl = await QRCode.toDataURL(serializedPayload, {
    errorCorrectionLevel,
    type: 'image/png',
    width,
    margin: 4,
    color: {
      dark: '#060B18',
      light: '#FFFFFF',
    },
  });

  return {
    dataUrl,
    errorCorrectionLevel,
    payloadBytes,
    width,
  };
}

/**
 * Triggers a clean browser download of the generated QR PNG file.
 */
export function downloadQrPng(dataUrl: string, title?: string): void {
  const sanitizedTitle = (title ?? 'aes-qr-security')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const filename = `${sanitizedTitle || 'aes-qr-security'}-${timestamp}.png`;

  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
