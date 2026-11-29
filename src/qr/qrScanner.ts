import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import jsQR from 'jsqr';

export interface CameraDeviceInfo {
  id: string;
  label: string;
}

export interface CameraErrorInfo {
  title: string;
  message: string;
  suggestions: string[];
}

export function isCameraApiSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

/**
 * Classifies browser camera errors into clear Vietnamese troubleshooting messages.
 */
export function mapCameraError(error: unknown): CameraErrorInfo {
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error ?? '');
  const lower = raw.toLowerCase();

  if (lower.includes('notallowed') || lower.includes('permission') || lower.includes('denied')) {
    return {
      title: 'Trình duyệt từ chối quyền truy cập camera',
      message: 'Bạn chưa cấp quyền camera cho trang web này hoặc quyền đang bị chặn trong cài đặt trình duyệt.',
      suggestions: [
        'Nhấn biểu tượng ổ khóa (hoặc cài đặt trang) cạnh thanh địa chỉ trình duyệt và chọn "Cho phép" đối với Camera.',
        'Nếu ứng dụng đang mở trong khung xem trước nhúng, hãy mở liên kết trong tab mới hoặc dùng phương thức "Tải ảnh QR".',
        'Thử tải lại trang sau khi đã bật quyền truy cập camera.',
      ],
    };
  }

  if (lower.includes('notfound') || lower.includes('no camera') || lower.includes('devicenotfound')) {
    return {
      title: 'Không tìm thấy thiết bị camera',
      message: 'Hệ thống không phát hiện thấy camera nào đang kết nối trên thiết bị của bạn.',
      suggestions: [
        'Kiểm tra xem webcam có đang được cắm chắc chắn hoặc bật công tắc vật lý hay không.',
        'Sử dụng tab "Tải ảnh QR" để chọn ảnh PNG/JPG trực tiếp từ máy tính.',
      ],
    };
  }

  if (lower.includes('notreadable') || lower.includes('trackstart') || lower.includes('in use')) {
    return {
      title: 'Camera đang được ứng dụng khác sử dụng',
      message: 'Không thể khởi động luồng video vì camera đang bận bởi một phần mềm hoặc tab khác.',
      suggestions: [
        'Đóng các ứng dụng họp trực tuyến (Zoom, Meet, Teams) hoặc tab trình duyệt khác đang dùng camera.',
        'Thử bấm "Bật camera quét QR" lại một lần nữa.',
      ],
    };
  }

  if (lower.includes('insecure') || lower.includes('https') || !isCameraApiSupported()) {
    return {
      title: 'Môi trường chưa hỗ trợ truy cập camera',
      message: 'Trình duyệt yêu cầu kết nối bảo mật HTTPS (hoặc localhost) để cấp quyền truy cập camera.',
      suggestions: [
        'Đảm bảo địa chỉ trang web bắt đầu bằng https:// hoặc chạy trên localhost.',
        'Sử dụng phương thức "Tải ảnh QR" (hỗ trợ PNG/JPG) — hoạt động ổn định trên mọi thiết bị.',
      ],
    };
  }

  return {
    title: 'Không thể khởi động camera',
    message: 'Đã xảy ra sự cố khi kết nối với camera thiết bị.',
    suggestions: [
      'Kiểm tra quyền truy cập camera trong cài đặt hệ điều hành và trình duyệt.',
      'Chuyển sang tab "Tải ảnh QR" để giải mã từ tệp ảnh PNG/JPG có sẵn.',
    ],
  };
}

/**
 * Lists available cameras on the user's device.
 */
export async function listCameras(): Promise<CameraDeviceInfo[]> {
  if (!isCameraApiSupported()) {
    return [];
  }
  const devices = await Html5Qrcode.getCameras();
  return devices.map((d, index) => ({
    id: d.id,
    label: d.label || `Camera ${index + 1}`,
  }));
}

/**
 * Controller wrapper around Html5Qrcode for live camera QR scanning.
 */
export class QrCameraController {
  private instance: Html5Qrcode | null = null;
  private running = false;

  public isRunning(): boolean {
    return this.running;
  }

  public async start(
    containerElementId: string,
    onDecoded: (decodedText: string) => void,
    preferredCameraId?: string
  ): Promise<void> {
    if (!isCameraApiSupported()) {
      throw new Error('Insecure context or MediaDevices API unavailable');
    }

    await this.stop();

    const scanner = new Html5Qrcode(containerElementId, {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    });
    this.instance = scanner;

    const config = {
      fps: 10,
      qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
        const edge = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.72);
        const clamped = Math.max(180, Math.min(edge, 300));
        return { width: clamped, height: clamped };
      },
      aspectRatio: 1.333,
    };

    let hasTriggered = false;
    const handleSuccess = (decodedText: string) => {
      if (hasTriggered) return;
      hasTriggered = true;
      onDecoded(decodedText);
    };

    const cameraConfig: string | MediaTrackConstraints = preferredCameraId
      ? preferredCameraId
      : { facingMode: 'environment' };

    try {
      await scanner.start(cameraConfig, config, handleSuccess, () => {
        // Ignore frame-by-frame scan misses while waiting for QR alignment
      });
      this.running = true;
    } catch (firstErr) {
      // If environment facingMode fails on desktop webcams, retry with user facingMode
      if (!preferredCameraId) {
        try {
          await scanner.start({ facingMode: 'user' }, config, handleSuccess, () => {});
          this.running = true;
          return;
        } catch {
          // Clean up and rethrow original error
        }
      }
      await this.stop();
      throw firstErr;
    }
  }

  public async stop(): Promise<void> {
    if (this.instance) {
      try {
        if (this.running) {
          await this.instance.stop();
        }
      } catch {
        // Ignore stop errors if stream already closed
      }
      try {
        this.instance.clear();
      } catch {
        // Ignore clear errors if DOM already unmounted
      }
      this.instance = null;
    }
    this.running = false;
  }
}

function loadImageFromSource(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh. Vui lòng chọn tệp PNG hoặc JPG hợp lệ.'));
    img.src = src;
  });
}

function tryJsQrDecode(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  padding = 0
): string | null {
  if (targetWidth <= 0 || targetHeight <= 0) return null;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth + padding * 2;
    canvas.height = targetHeight + padding * 2;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, padding, padding, targetWidth, targetHeight);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const result = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth',
    });
    return result?.data ?? null;
  } catch {
    return null;
  }
}

/**
 * Decodes a QR code from an image Data URL (used by automated tests & previews).
 * Caps maximum canvas resolution to avoid memory spikes on high-megapixel mobile photos.
 */
export async function decodeQrFromDataUrl(dataUrl: string): Promise<string> {
  const img = await loadImageFromSource(dataUrl);
  const naturalMax = Math.max(img.naturalWidth, img.naturalHeight);
  if (naturalMax <= 0) {
    throw new Error('Kích thước ảnh không hợp lệ.');
  }

  const attempts: Array<[number, number, number]> = [];

  if (naturalMax <= 1600) {
    attempts.push([img.naturalWidth, img.naturalHeight, 0]);
    attempts.push([img.naturalWidth, img.naturalHeight, 24]);
  } else {
    const scale1600 = 1600 / naturalMax;
    attempts.push([
      Math.round(img.naturalWidth * scale1600),
      Math.round(img.naturalHeight * scale1600),
      20,
    ]);
  }

  if (naturalMax > 900) {
    const scale900 = 900 / naturalMax;
    attempts.push([
      Math.round(img.naturalWidth * scale900),
      Math.round(img.naturalHeight * scale900),
      20,
    ]);
  }

  if (naturalMax > 600) {
    const scale600 = 600 / naturalMax;
    attempts.push([
      Math.round(img.naturalWidth * scale600),
      Math.round(img.naturalHeight * scale600),
      16,
    ]);
  }

  for (const [w, h, pad] of attempts) {
    const decoded = tryJsQrDecode(img, w, h, pad);
    if (decoded) {
      return decoded;
    }
  }

  throw new Error('Không tìm thấy mã QR hợp lệ trong ảnh này.');
}

/**
 * Decodes a QR code from an uploaded PNG/JPG image file.
 * Uses multi-pass Canvas + jsQR first, with Html5Qrcode file scanner fallback.
 */
export async function scanQrImageFile(file: File): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
  if (!allowedTypes.includes(file.type) && !/\.(png|jpe?g|webp)$/i.test(file.name)) {
    throw new Error('Định dạng ảnh không được hỗ trợ. Vui lòng tải lên tệp PNG hoặc JPG.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    try {
      return await decodeQrFromDataUrl(objectUrl);
    } catch {
      // Fallback to Html5Qrcode file scanner
      const tempId = `qr-file-fallback-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const tempDiv = document.createElement('div');
      tempDiv.id = tempId;
      tempDiv.style.display = 'none';
      document.body.appendChild(tempDiv);

      const fileScanner = new Html5Qrcode(tempId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
      });

      try {
        const result = await fileScanner.scanFileV2(file, false);
        return result.decodedText;
      } finally {
        try {
          fileScanner.clear();
        } catch {
          // Ignore cleanup errors
        }
        if (tempDiv.parentNode) {
          tempDiv.parentNode.removeChild(tempDiv);
        }
      }
    }
  } catch {
    throw new Error(
      'Không nhận diện được mã QR trong ảnh. Hãy đảm bảo ảnh rõ nét, không bị cắt góc và có vùng viền trắng quanh mã QR.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
