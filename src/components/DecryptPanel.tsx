import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  ImageUp,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { decryptMessage, DecryptionError } from '../crypto/aesDecrypt';
import { parseAndValidatePayload } from '../crypto/encoding';
import {
  listCameras,
  mapCameraError,
  QrCameraController,
  scanQrImageFile,
  type CameraDeviceInfo,
  type CameraErrorInfo,
} from '../qr/qrScanner';
import type {
  DecryptionResult,
  ParsedPayloadValidation,
  PipelineTelemetry,
} from '../types/crypto';
import { copyTextToClipboard } from '../utils/clipboard';

type InputMethod = 'camera' | 'upload' | 'paste';

interface DecryptPanelProps {
  externalPayload?: string | null;
  onConsumeExternalPayload: () => void;
  onDecrypted: (
    success: boolean,
    iterations: number,
    payloadBytes: number,
    note?: string
  ) => void;
  onPipelineUpdate: (telemetry: PipelineTelemetry) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function DecryptPanel({
  externalPayload,
  onConsumeExternalPayload,
  onDecrypted,
  onPipelineUpdate,
  onNotify,
}: DecryptPanelProps) {
  // Strictly alphanumeric CSS-safe ID (avoids React 19 useId() special characters breaking html5-qrcode)
  const scannerRegionIdRef = useRef(
    `qr-camera-region-${Math.random().toString(36).slice(2, 9)}`
  );
  const scannerRegionId = scannerRegionIdRef.current;
  const cameraControllerRef = useRef<QrCameraController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isMountedRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);

  const [method, setMethod] = useState<InputMethod>('upload');
  const [rawQrData, setRawQrData] = useState('');
  const [validation, setValidation] = useState<ParsedPayloadValidation | null>(null);

  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameras, setCameras] = useState<CameraDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraError, setCameraError] = useState<CameraErrorInfo | null>(null);

  // Image upload state
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isScanningImage, setIsScanningImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Decryption state
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [decryptError, setDecryptError] = useState<string | null>(null);
  const [decryptionResult, setDecryptionResult] = useState<DecryptionResult | null>(null);
  const [copiedPlaintext, setCopiedPlaintext] = useState(false);

  const stopCamera = async () => {
    if (cameraControllerRef.current) {
      await cameraControllerRef.current.stop();
    }
    if (isMountedRef.current) {
      setCameraActive(false);
      setCameraLoading(false);
    }
  };

  // Cleanup camera & timers strictly on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (cameraControllerRef.current) {
        void cameraControllerRef.current.stop();
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Revoke previous preview Object URL independently without disturbing camera
  useEffect(() => {
    return () => {
      if (uploadedPreviewUrl) {
        URL.revokeObjectURL(uploadedPreviewUrl);
      }
    };
  }, [uploadedPreviewUrl]);

  const applyScannedData = (text: string, sourceLabel: string) => {
    setRawQrData(text);
    setDecryptionResult(null);
    setDecryptError(null);

    const check = parseAndValidatePayload(text);
    setValidation(check);

    if (check.valid && check.payload) {
      onPipelineUpdate({
        activeStage: 6,
        mode: 'decrypt',
        iterations: check.payload.iter,
        payloadBytes: check.details?.payloadBytes,
      });
      onNotify(
        'success',
        `Đã đọc mã QR từ ${sourceLabel}`,
        `Phát hiện gói dữ liệu ${check.payload.alg} hợp lệ. Vui lòng nhập mật khẩu để giải mã.`
      );
    } else {
      onNotify(
        'error',
        'Dữ liệu QR không đúng định dạng',
        check.error ?? 'Mã QR không chứa gói dữ liệu hợp lệ của AES QR SECURITY.'
      );
    }
  };

  // Receive payload transferred directly from EncryptPanel
  useEffect(() => {
    if (externalPayload) {
      setMethod('paste');
      void stopCamera();
      applyScannedData(externalPayload, 'tab Mã hóa');
      onConsumeExternalPayload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPayload]);

  const handleSwitchMethod = async (next: InputMethod) => {
    if (next !== 'camera' && (cameraActive || cameraLoading)) {
      await stopCamera();
    }
    setCameraError(null);
    setUploadError(null);
    setMethod(next);
  };

  const handleStartCamera = async (overrideCameraId?: string) => {
    if (cameraLoading) return;
    setCameraError(null);
    setCameraLoading(true);

    try {
      // Wait one animation frame so the viewfinder container is visibly mounted with non-zero dimensions
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      if (!isMountedRef.current) return;

      if (!cameraControllerRef.current) {
        cameraControllerRef.current = new QrCameraController();
      }

      await cameraControllerRef.current.start(
        scannerRegionId,
        async (decodedText) => {
          await stopCamera();
          if (isMountedRef.current) {
            applyScannedData(decodedText, 'camera');
          }
        },
        overrideCameraId || selectedCameraId || undefined
      );

      if (!isMountedRef.current) {
        await cameraControllerRef.current.stop();
        return;
      }

      setCameraActive(true);
      try {
        const list = await listCameras();
        if (isMountedRef.current) {
          setCameras(list);
          if (!selectedCameraId && list.length > 0) {
            setSelectedCameraId(list[0].id);
          }
        }
      } catch {
        // Device enumeration optional if camera stream already works
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setCameraActive(false);
      const mapped = mapCameraError(err);
      setCameraError(mapped);
      onNotify('error', mapped.title, mapped.message);
    } finally {
      if (isMountedRef.current) {
        setCameraLoading(false);
      }
    }
  };

  const handleImageFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setDecryptionResult(null);
    setDecryptError(null);
    setIsScanningImage(true);

    const preview = URL.createObjectURL(file);
    setUploadedPreviewUrl(preview);
    setUploadedFileName(file.name);

    try {
      const decoded = await scanQrImageFile(file);
      if (isMountedRef.current) {
        applyScannedData(decoded, `ảnh "${file.name}"`);
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      const msg = err instanceof Error ? err.message : 'Không thể đọc mã QR từ ảnh đã tải lên.';
      setUploadError(msg);
      setRawQrData('');
      setValidation(null);
      onNotify('error', 'Không đọc được mã QR', msg);
    } finally {
      if (isMountedRef.current) {
        setIsScanningImage(false);
      }
    }
  };

  const handleManualPasteAnalyze = (value: string) => {
    setRawQrData(value);
    setDecryptionResult(null);
    setDecryptError(null);
    if (!value.trim()) {
      setValidation(null);
      return;
    }
    const check = parseAndValidatePayload(value);
    setValidation(check);
    if (check.valid && check.payload) {
      onPipelineUpdate({
        activeStage: 6,
        mode: 'decrypt',
        iterations: check.payload.iter,
        payloadBytes: check.details?.payloadBytes,
      });
    }
  };

  const handleDecrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDecrypting) return;
    setDecryptError(null);
    setDecryptionResult(null);

    if (!validation?.valid || !validation.payload) {
      setDecryptError('Vui lòng quét mã QR, tải ảnh QR hoặc dán chuỗi mã hóa hợp lệ trước khi giải mã.');
      return;
    }

    if (!password) {
      setDecryptError('Vui lòng nhập mật khẩu bí mật tương ứng để giải mã.');
      return;
    }

    setIsDecrypting(true);
    onPipelineUpdate({
      activeStage: 7,
      mode: 'decrypt',
      iterations: validation.payload.iter,
      payloadBytes: validation.details?.payloadBytes,
    });

    try {
      await new Promise((resolve) => setTimeout(resolve, 40));

      const result = await decryptMessage(rawQrData, password);
      if (!isMountedRef.current) return;
      setDecryptionResult(result);

      onDecrypted(
        true,
        result.payload.iter,
        validation.details?.payloadBytes ?? rawQrData.length,
        'Xác thực GCM Tag thành công'
      );

      onPipelineUpdate({
        activeStage: 8,
        mode: 'decrypt',
        iterations: result.payload.iter,
        payloadBytes: validation.details?.payloadBytes,
        verified: true,
        durationMs: result.durationMs,
      });

      onNotify(
        'success',
        'Giải mã & Xác thực thành công',
        `Thông điệp gốc đã được khôi phục an toàn trong ${result.durationMs} ms.`
      );
    } catch (err) {
      if (!isMountedRef.current) return;
      const msg =
        err instanceof DecryptionError || err instanceof Error
          ? err.message
          : 'Giải mã thất bại do mật khẩu sai hoặc dữ liệu đã bị thay đổi.';

      setDecryptError(msg);
      onDecrypted(
        false,
        validation.payload.iter,
        validation.details?.payloadBytes ?? rawQrData.length,
        'Sai mật khẩu hoặc dữ liệu bị chỉnh sửa'
      );
      onNotify('error', 'Giải mã thất bại', msg);
    } finally {
      if (isMountedRef.current) {
        setIsDecrypting(false);
      }
    }
  };

  const handleCopyPlaintext = async () => {
    if (!decryptionResult) return;
    const ok = await copyTextToClipboard(decryptionResult.plaintext);
    if (ok) {
      setCopiedPlaintext(true);
      onNotify('success', 'Đã sao chép thông điệp gốc');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedPlaintext(false), 2000);
    } else {
      onNotify('error', 'Không thể sao chép tự động');
    }
  };

  const handleReset = async () => {
    await stopCamera();
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
    setUploadError(null);
    setCameraError(null);
    setRawQrData('');
    setValidation(null);
    setPassword('');
    setShowPassword(false);
    setDecryptError(null);
    setDecryptionResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onPipelineUpdate({ activeStage: 0, mode: 'idle' });
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: QR Input Methods (Camera / Upload / Paste) */}
      <div className="space-y-5 lg:col-span-6">
        <div>
          <p className="text-sm font-medium text-slate-200">Bước 1. Chọn phương thức đọc mã QR</p>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#060B18] p-1">
            <button
              type="button"
              onClick={() => handleSwitchMethod('camera')}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                method === 'camera'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Quét camera</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMethod('upload')}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                method === 'upload'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <ImageUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Tải ảnh QR</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMethod('paste')}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                method === 'paste'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Dán chuỗi</span>
            </button>
          </div>
        </div>

        {/* Method 1: Live Camera Scanner */}
        {method === 'camera' && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#060B18]">
              <div
                id={scannerRegionId}
                className={`w-full overflow-hidden bg-black/50 ${
                  cameraActive || cameraLoading ? 'min-h-[270px]' : 'hidden'
                }`}
              />

              {!cameraActive && !cameraLoading && (
                <div className="flex min-h-[250px] flex-col items-center justify-center p-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600/15 text-blue-400">
                    <Camera className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-200">
                    Quét mã QR trực tiếp bằng camera
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                    Đưa mã QR vào khung ngắm camera. Hệ thống sẽ tự động nhận diện và trích xuất dữ
                    liệu mã hóa.
                  </p>
                  <button
                    type="button"
                    disabled={cameraLoading}
                    onClick={() => void handleStartCamera()}
                    className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Bật camera quét QR</span>
                  </button>
                </div>
              )}

              {cameraLoading && !cameraActive && (
                <div className="flex items-center justify-center gap-2 border-t border-slate-800 bg-[#0B1224] px-4 py-3 text-xs text-blue-300">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Đang xin quyền truy cập và khởi động camera...</span>
                </div>
              )}
            </div>

            {cameraActive && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                {cameras.length > 1 && (
                  <select
                    aria-label="Chọn camera"
                    value={selectedCameraId}
                    onChange={(e) => {
                      setSelectedCameraId(e.target.value);
                      void handleStartCamera(e.target.value);
                    }}
                    className="max-w-[220px] truncate rounded-lg border border-slate-700 bg-[#060B18] px-3 py-2 text-xs text-slate-200"
                  >
                    {cameras.map((cam) => (
                      <option key={cam.id} value={cam.id}>
                        {cam.label}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-950/60"
                >
                  <CameraOff className="h-4 w-4" aria-hidden="true" />
                  <span>Tắt camera</span>
                </button>
              </div>
            )}

            {/* Helpful camera troubleshooting guide when camera fails */}
            {cameraError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-4 text-xs text-amber-100"
              >
                <p className="font-semibold text-amber-300">{cameraError.title}</p>
                <p className="mt-1 text-slate-300">{cameraError.message}</p>
                <ul className="mt-2.5 list-disc space-y-1 pl-4 text-slate-300">
                  {cameraError.suggestions.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => void handleSwitchMethod('upload')}
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-400 underline-offset-4 hover:text-blue-300 hover:underline"
                >
                  <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chuyển sang tải ảnh QR (PNG/JPG)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Method 2: Upload PNG/JPG QR Image */}
        {method === 'upload' && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const droppedFile = e.dataTransfer.files?.[0];
                void handleImageFileSelected(droppedFile);
              }}
              className="flex min-h-[250px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#060B18]/70 p-6 text-center transition-colors hover:border-blue-500/60"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                onChange={(e) => void handleImageFileSelected(e.target.files?.[0])}
                className="hidden"
                id="qr-image-upload-input"
              />

              {isScanningImage ? (
                <div className="flex flex-col items-center">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-400" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-slate-200">
                    Đang phân tích và đọc mã QR từ ảnh...
                  </p>
                </div>
              ) : uploadedPreviewUrl ? (
                <div className="flex flex-col items-center">
                  <img
                    src={uploadedPreviewUrl}
                    alt="Ảnh mã QR đã tải lên"
                    className="h-40 w-40 rounded-lg border border-slate-700 bg-white object-contain p-1.5"
                  />
                  <p className="mt-2.5 max-w-xs truncate text-xs font-medium text-slate-300">
                    {uploadedFileName}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                  >
                    <ImageUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chọn ảnh QR khác</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600/15 text-blue-400">
                    <ImageUp className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-slate-200">
                    Kéo thả ảnh mã QR vào đây hoặc chọn từ máy
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Hỗ trợ định dạng PNG, JPG, JPEG · Tự động đọc và kiểm tra cấu trúc dữ liệu
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                  >
                    <ImageUp className="h-4 w-4" aria-hidden="true" />
                    <span>Chọn ảnh QR (PNG / JPG)</span>
                  </button>
                </>
              )}
            </div>

            {uploadError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 p-3.5 text-xs text-rose-200"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>
        )}

        {/* Method 3: Paste Encrypted String Directly */}
        {method === 'paste' && (
          <div>
            <label htmlFor="paste-payload-input" className="block text-xs font-medium text-slate-400">
              Dán chuỗi JSON mã hóa nhận được từ mã QR
            </label>
            <textarea
              id="paste-payload-input"
              rows={7}
              value={rawQrData}
              onChange={(e) => handleManualPasteAnalyze(e.target.value)}
              placeholder='{"v":1,"alg":"AES-256-GCM","kdf":"PBKDF2-SHA256","iter":250000,"salt":"...","iv":"...","ct":"..."}'
              className="mt-2 block w-full rounded-lg border border-slate-700/80 bg-[#060B18] p-3 font-mono text-xs leading-relaxed text-slate-200 placeholder-slate-600 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>
        )}

        {/* Parsed QR Structure Inspection */}
        {validation && (
          <div
            className={`rounded-xl border p-4 text-xs ${
              validation.valid
                ? 'border-emerald-500/30 bg-emerald-950/15'
                : 'border-rose-500/40 bg-rose-950/25'
            }`}
          >
            {validation.valid && validation.payload ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Cấu trúc dữ liệu QR hợp lệ — Sẵn sàng giải mã</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1 text-slate-300">
                  <div>
                    <span className="text-slate-400">Thuật toán: </span>
                    <span className="font-mono text-white">{validation.payload.alg}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Phiên bản: </span>
                    <span className="font-mono text-white">v{validation.payload.v}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Dẫn xuất khóa: </span>
                    <span className="font-mono text-white">{validation.payload.kdf}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Vòng lặp: </span>
                    <span className="font-mono text-white tabular-nums">
                      {validation.payload.iter.toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Salt / IV: </span>
                    <span className="font-mono text-white tabular-nums">
                      {(validation.details?.saltBytes ?? 16) * 8}-bit / {(validation.details?.ivBytes ?? 12) * 8}-bit
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Ciphertext + Tag: </span>
                    <span className="font-mono text-white tabular-nums">
                      {validation.details?.ciphertextBytes.toLocaleString('vi-VN')} byte
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 text-rose-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-rose-300">Dữ liệu QR không hợp lệ</p>
                  <p className="mt-1 leading-relaxed">{validation.error}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Password Entry & Decrypted Message Result */}
      <div className="flex flex-col border-t border-slate-800/80 pt-6 lg:col-span-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <form onSubmit={handleDecrypt} className="space-y-5" noValidate>
          <div>
            <label htmlFor="decrypt-password" className="block text-sm font-medium text-slate-200">
              Bước 2. Nhập mật khẩu bí mật để giải mã <span className="text-rose-400">*</span>
            </label>
            <div className="relative mt-2">
              <input
                id="decrypt-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="off"
                placeholder="Nhập đúng mật khẩu đã dùng khi mã hóa..."
                className="block w-full rounded-lg border border-slate-700/80 bg-[#060B18] py-2.5 pl-3.5 pr-11 text-sm text-white placeholder-slate-500 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu'}
                className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center text-slate-400 transition-colors hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-400">
              Hệ thống sẽ dẫn xuất lại khóa AES-256 từ mật khẩu và Salt trong mã QR, đồng thời kiểm
              tra thẻ xác thực GCM trước khi hiển thị nội dung.
            </p>
          </div>

          {decryptError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <span>{decryptError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={isDecrypting || !validation?.valid}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDecrypting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Đang xác thực & giải mã...</span>
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  <span>Giải mã thông điệp</span>
                </>
              )}
            </button>

            {(rawQrData || uploadedPreviewUrl || decryptionResult) && (
              <button
                type="button"
                onClick={() => void handleReset()}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Làm mới</span>
              </button>
            )}
          </div>
        </form>

        {/* Decrypted Plaintext Area — Strictly hidden until GCM authentication succeeds */}
        <div className="mt-6 flex flex-1 flex-col border-t border-slate-800/80 pt-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Thông điệp sau khi giải mã</h3>
            {decryptionResult && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Toàn vẹn GCM đã xác thực · {decryptionResult.durationMs} ms</span>
              </span>
            )}
          </div>

          {!decryptionResult ? (
            <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#060B18]/60 p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800/70 text-slate-400">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-300">
                Thông điệp gốc đang được bảo vệ
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                Nội dung gốc sẽ chỉ hiển thị sau khi mật khẩu khớp và thẻ xác thực GCM Authentication
                Tag vượt qua kiểm tra toàn vẹn.
              </p>
            </div>
          ) : (
            <div className="mt-3 flex flex-1 flex-col space-y-3">
              <div className="flex-1 rounded-xl border border-emerald-500/35 bg-[#060B18] p-4">
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-100">
                  {decryptionResult.plaintext}
                </p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {decryptionResult.plaintext.length.toLocaleString('vi-VN')} ký tự UTF-8
                </span>
                <button
                  type="button"
                  onClick={handleCopyPlaintext}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800"
                >
                  {copiedPlaintext ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Đã sao chép</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sao chép thông điệp</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
