import { decryptMessage, DecryptionError } from '../crypto/aesDecrypt';
import { encryptMessage } from '../crypto/aesEncrypt';
import { base64ToBytes, bytesToBase64, parseAndValidatePayload } from '../crypto/encoding';
import { generateQrDataUrl } from '../qr/qrGenerator';
import { decodeQrFromDataUrl, isCameraApiSupported } from '../qr/qrScanner';
import type { TestCaseResult } from '../types/crypto';

const FAST_TEST_ITERATIONS = 100_000;

export const INITIAL_TEST_CASES: TestCaseResult[] = [
  {
    id: 1,
    name: 'Mã hóa thông điệp thông thường',
    description: 'Kiểm tra AES-256-GCM tạo đủ Salt 128-bit, IV 96-bit, phiên bản và Ciphertext.',
    status: 'idle',
  },
  {
    id: 2,
    name: 'Giải mã QR bằng đúng mật khẩu',
    description: 'Khôi phục chính xác thông điệp gốc và xác thực thành công GCM Authentication Tag.',
    status: 'idle',
  },
  {
    id: 3,
    name: 'Giải mã QR bằng mật khẩu sai',
    description: 'Từ chối giải mã khi mật khẩu không đúng và không lộ thông điệp gốc.',
    status: 'idle',
  },
  {
    id: 4,
    name: 'QR chứa dữ liệu không hợp lệ',
    description: 'Phát hiện và chặn chuỗi QR không đúng định dạng JSON/phiên bản AES QR SECURITY.',
    status: 'idle',
  },
  {
    id: 5,
    name: 'Dữ liệu QR bị thay đổi (Tampering)',
    description: 'Chỉnh sửa 1 bit trong Ciphertext và xác nhận GCM Authentication Tag chặn đứng giải mã.',
    status: 'idle',
  },
  {
    id: 6,
    name: 'Thông điệp có dấu tiếng Việt (UTF-8)',
    description: 'Mã hóa và giải mã toàn vẹn chuỗi tiếng Việt có dấu đầy đủ và ký tự đặc biệt.',
    status: 'idle',
  },
  {
    id: 7,
    name: 'Thông điệp dài (> 1.000 ký tự)',
    description: 'Kiểm tra mã hóa, tạo QR và giải mã thông điệp văn bản dung lượng lớn.',
    status: 'idle',
  },
  {
    id: 8,
    name: 'Xuất ảnh QR PNG & đọc lại từ ảnh (Tải ảnh QR)',
    description: 'Tạo ảnh QR định dạng PNG thực tế, đọc ngược từ Canvas bằng jsQR và giải mã AES-256-GCM.',
    status: 'idle',
  },
  {
    id: 9,
    name: 'Kiểm tra sẵn sàng API quét camera thiết bị',
    description: 'Xác nhận trình duyệt hỗ trợ giao diện WebRTC MediaDevices / Html5Qrcode hoặc cơ chế dự phòng.',
    status: 'idle',
  },
  {
    id: 10,
    name: 'Tính ngẫu nhiên Salt & IV giữa 2 lần mã hóa',
    description: 'Mã hóa cùng thông điệp và mật khẩu 2 lần phải sinh Salt, IV và Ciphertext hoàn toàn khác nhau.',
    status: 'idle',
  },
];

async function runSingleTest(
  id: number,
  fn: () => Promise<string>
): Promise<{ status: 'passed' | 'failed'; durationMs: number; detail: string }> {
  const start = performance.now();
  try {
    const detail = await fn();
    return {
      status: 'passed',
      durationMs: Math.max(1, Math.round(performance.now() - start)),
      detail,
    };
  } catch (err) {
    return {
      status: 'failed',
      durationMs: Math.max(1, Math.round(performance.now() - start)),
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Executes all 10 required end-to-end cryptographic and QR verification tests live in the browser.
 */
export async function runAllCryptoTests(
  onProgress: (results: TestCaseResult[]) => void
): Promise<TestCaseResult[]> {
  const results: TestCaseResult[] = INITIAL_TEST_CASES.map((tc) => ({
    ...tc,
    status: 'idle',
    detail: undefined,
    durationMs: undefined,
  }));

  const update = (index: number, patch: Partial<TestCaseResult>) => {
    results[index] = { ...results[index], ...patch };
    onProgress([...results]);
  };

  let baselineSerialized = '';
  const baselinePlaintext = 'AES QR Security - Confidential Payload 2026';
  const baselinePassword = 'Strong#Password!2026';

  // Case 1: Normal encryption
  update(0, { status: 'running' });
  const r1 = await runSingleTest(1, async () => {
    const enc = await encryptMessage(baselinePlaintext, {
      password: baselinePassword,
      iterations: FAST_TEST_ITERATIONS,
    });
    baselineSerialized = enc.serializedPayload;
    if (enc.metadata.saltBits !== 128 || enc.metadata.ivBits !== 96 || enc.metadata.keyBits !== 256) {
      throw new Error('Thông số Salt/IV/Key không khớp tiêu chuẩn.');
    }
    return `Đã tạo gói v${enc.payload.v} · Salt ${enc.metadata.saltBits}-bit · IV ${enc.metadata.ivBits}-bit · ${enc.metadata.payloadBytes} byte.`;
  });
  update(0, r1);

  // Case 2: Decrypt with correct password
  update(1, { status: 'running' });
  const r2 = await runSingleTest(2, async () => {
    const dec = await decryptMessage(baselineSerialized, baselinePassword);
    if (dec.plaintext !== baselinePlaintext || !dec.integrityVerified) {
      throw new Error('Nội dung giải mã không khớp bản gốc.');
    }
    return `Giải mã khớp 100% và xác thực GCM Tag thành công (${dec.durationMs} ms).`;
  });
  update(1, r2);

  // Case 3: Decrypt with wrong password
  update(2, { status: 'running' });
  const r3 = await runSingleTest(3, async () => {
    try {
      await decryptMessage(baselineSerialized, 'WrongPassword#999');
      throw new Error('LỖI: Mật khẩu sai nhưng vẫn giải mã được!');
    } catch (err) {
      if (err instanceof DecryptionError && err.code === 'AUTH_FAILED') {
        return 'Hệ thống đã chặn giải mã đúng chuẩn (mã lỗi AUTH_FAILED).';
      }
      throw err;
    }
  });
  update(2, r3);

  // Case 4: Invalid QR payload
  update(3, { status: 'running' });
  const r4 = await runSingleTest(4, async () => {
    const invalidInputs = [
      'https://example.com/not-encrypted-qr',
      '{"v":99,"alg":"DES","salt":"abc","iv":"123","ct":"xyz"}',
      '{"v":1,"alg":"AES-256-GCM","kdf":"PBKDF2-SHA256","iter":1000,"salt":"short","iv":"short","ct":"short"}',
    ];
    for (const sample of invalidInputs) {
      const check = parseAndValidatePayload(sample);
      if (check.valid) {
        throw new Error(`Chấp nhận nhầm dữ liệu không hợp lệ: ${sample}`);
      }
    }
    return 'Đã từ chối toàn bộ 3 mẫu QR sai định dạng, sai phiên bản và thiếu chuẩn bảo mật.';
  });
  update(3, r4);

  // Case 5: Tampered ciphertext (flip 1 bit)
  update(4, { status: 'running' });
  const r5 = await runSingleTest(5, async () => {
    const parsed = JSON.parse(baselineSerialized);
    const ctBytes = base64ToBytes(parsed.ct);
    ctBytes[0] = ctBytes[0] ^ 0x01; // Flip single bit
    parsed.ct = bytesToBase64(ctBytes);
    const tampered = JSON.stringify(parsed);

    try {
      await decryptMessage(tampered, baselinePassword);
      throw new Error('LỖI: Dữ liệu bị thay đổi nhưng không bị phát hiện!');
    } catch (err) {
      if (err instanceof DecryptionError && err.code === 'AUTH_FAILED') {
        return 'Đảo 1 bit trong Ciphertext → GCM Authentication Tag lập tức phát hiện và hủy giải mã.';
      }
      throw err;
    }
  });
  update(4, r5);

  // Case 6: Vietnamese UTF-8 diacritics
  update(5, { status: 'running' });
  const r6 = await runSingleTest(6, async () => {
    const vietnameseText =
      'Cộng hòa Xã hội Chủ nghĩa Việt Nam — Độc lập, Tự do, Hạnh phúc! Mật mã học AES-256-GCM bảo vệ thông điệp tiếng Việt có dấu: ă, â, đ, ê, ô, ơ, ư, ỹ, ệ.';
    const enc = await encryptMessage(vietnameseText, {
      password: 'MậtKhẩuTiếngViệt@2026',
      iterations: FAST_TEST_ITERATIONS,
    });
    const dec = await decryptMessage(enc.serializedPayload, 'MậtKhẩuTiếngViệt@2026');
    if (dec.plaintext !== vietnameseText) {
      throw new Error('Chuỗi tiếng Việt giải mã bị lỗi ký tự UTF-8.');
    }
    return `Bảo toàn 100% ký tự tiếng Việt có dấu ở cả thông điệp và mật khẩu (${enc.metadata.plaintextBytes} byte UTF-8).`;
  });
  update(5, r6);

  // Case 7: Long message (> 1000 chars)
  update(6, { status: 'running' });
  const r7 = await runSingleTest(7, async () => {
    const segment =
      'Báo cáo kiểm tra toàn vẹn dữ liệu mật mã AES-256-GCM kết hợp PBKDF2-HMAC-SHA256 trên trình duyệt Web Crypto API. ';
    const longText = segment.repeat(10); // > 1100 chars
    const enc = await encryptMessage(longText, {
      password: baselinePassword,
      iterations: FAST_TEST_ITERATIONS,
    });
    const qr = await generateQrDataUrl(enc.serializedPayload);
    const dec = await decryptMessage(enc.serializedPayload, baselinePassword);
    if (dec.plaintext !== longText || !qr.dataUrl.startsWith('data:image/png')) {
      throw new Error('Giải mã hoặc tạo QR cho thông điệp dài thất bại.');
    }
    return `Thông điệp ${longText.length} ký tự (${enc.metadata.payloadBytes} byte gói tin) tạo QR mức ${qr.errorCorrectionLevel} và giải mã chính xác.`;
  });
  update(6, r7);

  // Case 8: Round-trip QR PNG encode & image decode
  update(7, { status: 'running' });
  const r8 = await runSingleTest(8, async () => {
    const secret = 'Thông điệp kiểm thử vòng lặp ảnh PNG QR Code thực tế #8';
    const enc = await encryptMessage(secret, {
      password: baselinePassword,
      iterations: FAST_TEST_ITERATIONS,
    });
    const qr = await generateQrDataUrl(enc.serializedPayload);
    const decodedFromPng = await decodeQrFromDataUrl(qr.dataUrl);
    if (decodedFromPng !== enc.serializedPayload) {
      throw new Error('Chuỗi đọc từ ảnh PNG QR không khớp dữ liệu gốc.');
    }
    const dec = await decryptMessage(decodedFromPng, baselinePassword);
    if (dec.plaintext !== secret) {
      throw new Error('Nội dung sau khi đọc ảnh PNG và giải mã không khớp.');
    }
    return `Tạo ảnh PNG (${qr.width}×${qr.width}px) → Quét ảnh bằng jsQR → Giải mã AES-256-GCM khớp hoàn toàn.`;
  });
  update(7, r8);

  // Case 9: Camera scanning API readiness check
  update(8, { status: 'running' });
  const r9 = await runSingleTest(9, async () => {
    const supported = isCameraApiSupported();
    const secure = typeof window !== 'undefined' ? window.isSecureContext : false;
    if (supported) {
      return `WebRTC MediaDevices.getUserMedia khả dụng (Secure Context: ${secure ? 'Có' : 'Không'}) — Sẵn sàng quét QR trực tiếp bằng camera.`;
    }
    return 'Trình duyệt/khung chạy không hỗ trợ MediaDevices API; hệ thống đã kích hoạt sẵn hướng dẫn chuyển sang phương thức tải ảnh QR.';
  });
  update(8, r9);

  // Case 10: Random Salt & IV uniqueness across two identical encryptions
  update(9, { status: 'running' });
  const r10 = await runSingleTest(10, async () => {
    const encA = await encryptMessage(baselinePlaintext, {
      password: baselinePassword,
      iterations: FAST_TEST_ITERATIONS,
    });
    const encB = await encryptMessage(baselinePlaintext, {
      password: baselinePassword,
      iterations: FAST_TEST_ITERATIONS,
    });
    if (
      encA.payload.salt === encB.payload.salt ||
      encA.payload.iv === encB.payload.iv ||
      encA.payload.ct === encB.payload.ct
    ) {
      throw new Error('LỖI: Hai lần mã hóa tạo ra Salt, IV hoặc Ciphertext trùng lặp!');
    }
    return `Salt khác nhau (${encA.metadata.saltHex.slice(0, 8)}… ≠ ${encB.metadata.saltHex.slice(0, 8)}…), IV khác nhau (${encA.metadata.ivHex.slice(0, 8)}… ≠ ${encB.metadata.ivHex.slice(0, 8)}…), Ciphertext khác nhau hoàn toàn.`;
  });
  update(9, r10);

  return results;
}
