import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { encryptMessage } from '../crypto/aesEncrypt';
import { CRYPTO_CONSTANTS, PBKDF2_ITERATION_PRESETS } from '../crypto/constants';
import { utf8ToBytes } from '../crypto/encoding';
import { downloadQrPng, generateQrDataUrl, type QrGenerationResult } from '../qr/qrGenerator';
import type { EncryptionResult, PipelineTelemetry } from '../types/crypto';
import { copyTextToClipboard } from '../utils/clipboard';
import { evaluatePasswordStrength } from '../utils/passwordStrength';

interface EncryptPanelProps {
  onEncrypted: (
    result: EncryptionResult,
    title: string,
    qrGenerated: boolean
  ) => void;
  onPipelineUpdate: (telemetry: PipelineTelemetry) => void;
  onTransferToDecrypt: (serializedPayload: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function EncryptPanel({
  onEncrypted,
  onPipelineUpdate,
  onTransferToDecrypt,
  onNotify,
}: EncryptPanelProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [iterations, setIterations] = useState<number>(CRYPTO_CONSTANTS.DEFAULT_PBKDF2_ITERATIONS);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrWarning, setQrWarning] = useState<string | null>(null);
  const [encryptionResult, setEncryptionResult] = useState<EncryptionResult | null>(null);
  const [qrResult, setQrResult] = useState<QrGenerationResult | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const plaintextBytes = useMemo(() => utf8ToBytes(message).length, [message]);
  const estimatedPayloadBytes = useMemo(() => {
    if (plaintextBytes === 0) return 0;
    const base64CtLength = Math.ceil((plaintextBytes + 16) / 3) * 4;
    return base64CtLength + 150;
  }, [plaintextBytes]);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const handleEncrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;
    setErrorMsg(null);
    setQrWarning(null);

    if (!message.trim()) {
      setErrorMsg('Vui lòng nhập nội dung thông điệp cần mã hóa.');
      return;
    }

    if (!password) {
      setErrorMsg('Vui lòng nhập mật khẩu bí mật để dẫn xuất khóa AES-256.');
      return;
    }

    setIsProcessing(true);
    onPipelineUpdate({
      activeStage: 2,
      mode: 'encrypt',
      plaintextBytes,
      iterations,
    });

    try {
      // Allow UI loading state to paint smoothly before CPU-intensive PBKDF2
      await new Promise((resolve) => setTimeout(resolve, 40));

      const result = await encryptMessage(message, {
        password,
        iterations,
      });

      setEncryptionResult(result);

      let generatedQr: QrGenerationResult | null = null;
      try {
        generatedQr = await generateQrDataUrl(result.serializedPayload);
        setQrResult(generatedQr);
      } catch (qrErr) {
        setQrResult(null);
        setQrWarning(
          qrErr instanceof Error
            ? qrErr.message
            : 'Không thể tạo mã QR do dung lượng dữ liệu quá lớn.'
        );
      }

      const displayTitle = title.trim() || `Thông điệp bảo mật (${result.metadata.plaintextBytes} byte)`;
      onEncrypted(result, displayTitle, Boolean(generatedQr));
      onPipelineUpdate({
        activeStage: 5,
        mode: 'encrypt',
        plaintextBytes: result.metadata.plaintextBytes,
        saltHex: result.metadata.saltHex,
        ivHex: result.metadata.ivHex,
        iterations: result.metadata.iterations,
        ciphertextBytes: result.metadata.ciphertextBytes,
        payloadBytes: result.metadata.payloadBytes,
        qrGenerated: Boolean(generatedQr),
        durationMs: result.metadata.durationMs,
      });

      onNotify(
        'success',
        'Mã hóa AES-256-GCM thành công',
        generatedQr
          ? `Đã sinh Salt/IV ngẫu nhiên và tạo mã QR trong ${result.metadata.durationMs} ms.`
          : `Đã mã hóa thành công (${result.metadata.durationMs} ms). Bạn có thể sao chép chuỗi mã hóa.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đã xảy ra lỗi trong quá trình mã hóa.';
      setErrorMsg(msg);
      onNotify('error', 'Mã hóa thất bại', msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyPayload = async () => {
    if (!encryptionResult) return;
    const ok = await copyTextToClipboard(encryptionResult.serializedPayload);
    if (ok) {
      setCopied(true);
      onNotify('success', 'Đã sao chép dữ liệu mã hóa', 'Chuỗi JSON bảo mật đã được lưu vào khay nhớ tạm.');
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify('error', 'Không thể sao chép tự động', 'Vui lòng bôi đen chuỗi mã hóa và sao chép thủ công.');
    }
  };

  const handleDownloadQr = () => {
    if (!qrResult) return;
    downloadQrPng(qrResult.dataUrl, title.trim() || 'aes-qr-security');
    onNotify('success', 'Đang tải xuống mã QR (PNG)', 'Ảnh mã QR độ nét cao đã được xuất về thiết bị.');
  };

  const handleReset = () => {
    setTitle('');
    setMessage('');
    setPassword('');
    setShowPassword(false);
    setErrorMsg(null);
    setQrWarning(null);
    setEncryptionResult(null);
    setQrResult(null);
    setCopied(false);
    onPipelineUpdate({ activeStage: 0, mode: 'idle' });
    onNotify('info', 'Đã làm mới biểu mẫu', 'Sẵn sàng tạo thông điệp và mã QR bảo mật mới.');
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Input Form */}
      <form onSubmit={handleEncrypt} className="space-y-5 lg:col-span-7" noValidate>
        <div>
          <label htmlFor="encrypt-title" className="block text-sm font-medium text-slate-200">
            Tên gợi nhớ thông điệp <span className="text-xs font-normal text-slate-400">(tùy chọn, dùng lưu lịch sử)</span>
          </label>
          <input
            id="encrypt-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            placeholder="Ví dụ: Mã khôi phục tài khoản, Ghi chú hợp đồng..."
            className="mt-2 block w-full rounded-lg border border-slate-700/80 bg-[#060B18] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="encrypt-message" className="block text-sm font-medium text-slate-200">
              Thông điệp cần bảo mật <span className="text-rose-400">*</span>
            </label>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {message.length.toLocaleString('vi-VN')} ký tự · {plaintextBytes.toLocaleString('vi-VN')} byte
            </span>
          </div>
          <textarea
            id="encrypt-message"
            rows={5}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Nhập thông điệp văn bản cần mã hóa bằng AES-256-GCM (hỗ trợ đầy đủ tiếng Việt có dấu)..."
            className="mt-2 block w-full resize-y rounded-lg border border-slate-700/80 bg-[#060B18] px-3.5 py-3 text-sm leading-relaxed text-white placeholder-slate-500 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          {estimatedPayloadBytes > CRYPTO_CONSTANTS.QR_RECOMMENDED_MAX_BYTES && (
            <p className="mt-1.5 text-xs text-amber-400">
              Ước tính gói dữ liệu khoảng {estimatedPayloadBytes.toLocaleString('vi-VN')} byte (mức QR tối đa an toàn là{' '}
              {CRYPTO_CONSTANTS.QR_SAFE_MAX_BYTES.toLocaleString('vi-VN')} byte). Mã QR sẽ mật độ cao hơn.
            </p>
          )}
        </div>

        <div>
          <label htmlFor="encrypt-password" className="block text-sm font-medium text-slate-200">
            Mật khẩu bí mật <span className="text-rose-400">*</span>
          </label>
          <div className="relative mt-2">
            <input
              id="encrypt-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Nhập mật khẩu dùng để dẫn xuất khóa AES-256..."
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

          {/* Password strength bar with explicit accessible text */}
          <div className="mt-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Độ mạnh mật khẩu:</span>
              <span className={`font-semibold ${strength.textClass}`}>{strength.label}</span>
            </div>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition-colors ${
                    strength.score >= step ? strength.barClass : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>
            <p className="mt-1.5 text-xs text-slate-400">{strength.hint}</p>
          </div>
        </div>

        {/* Cryptographic Parameter Configuration */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-800/80 pt-5 sm:grid-cols-2">
          <div>
            <label htmlFor="key-length-select" className="block text-sm font-medium text-slate-200">
              Độ dài khóa mật mã
            </label>
            <select
              id="key-length-select"
              value="AES-256-GCM"
              disabled
              className="mt-2 block w-full cursor-not-allowed rounded-lg border border-slate-800 bg-[#060B18]/70 px-3.5 py-2.5 font-mono text-sm text-blue-300"
            >
              <option value="AES-256-GCM">AES-256-GCM (256-bit · Bắt buộc)</option>
            </select>
            <p className="mt-1.5 text-xs text-slate-400">
              Cố định chuẩn AES-256-GCM kèm thẻ xác thực toàn vẹn 128-bit.
            </p>
          </div>

          <div>
            <label htmlFor="pbkdf2-iterations" className="block text-sm font-medium text-slate-200">
              Số vòng lặp PBKDF2-SHA256
            </label>
            <select
              id="pbkdf2-iterations"
              value={iterations}
              onChange={(e) => setIterations(Number(e.target.value))}
              className="mt-2 block w-full cursor-pointer rounded-lg border border-slate-700/80 bg-[#060B18] px-3.5 py-2.5 text-sm text-white transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              {PBKDF2_ITERATION_PRESETS.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-xs text-slate-400">
              {PBKDF2_ITERATION_PRESETS.find((p) => p.value === iterations)?.description}
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-rose-500/40 bg-rose-950/30 p-3.5 text-sm text-rose-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={isProcessing}
            className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang dẫn xuất khóa & mã hóa...</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Mã hóa thông điệp</span>
              </>
            )}
          </button>

          {encryptionResult && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Tạo mã mới</span>
            </button>
          )}
        </div>
      </form>

      {/* Right: Output QR & Ciphertext Inspection */}
      <div className="flex flex-col border-t border-slate-800/80 pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Kết quả mã QR & Dữ liệu mã hóa</h3>
          {encryptionResult && (
            <span className="font-mono text-xs text-emerald-400 tabular-nums">
              Hoàn tất · {encryptionResult.metadata.durationMs} ms
            </span>
          )}
        </div>

        {!encryptionResult ? (
          <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#060B18]/60 p-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-800/70 text-slate-400">
              <QrCode className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="mt-4 text-sm font-medium text-slate-200">
              Chưa có mã QR nào được tạo
            </p>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400">
              Nhập thông điệp và mật khẩu bí mật ở cột bên trái, sau đó nhấn &ldquo;Mã hóa thông
              điệp&rdquo; để tạo mã QR AES-256-GCM.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            {/* QR Code Display */}
            {qrResult ? (
              <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-[#060B18] p-5">
                <div className="rounded-lg bg-white p-3">
                  <img
                    src={qrResult.dataUrl}
                    alt="Mã QR chứa thông điệp đã mã hóa AES-256-GCM"
                    className="h-56 w-56 object-contain sm:h-60 sm:w-60"
                  />
                </div>
                <p className="mt-3 text-center text-xs text-slate-400 tabular-nums">
                  Mức sửa lỗi QR: {qrResult.errorCorrectionLevel} · Kích thước gói:{' '}
                  {qrResult.payloadBytes.toLocaleString('vi-VN')} byte
                </p>
              </div>
            ) : (
              qrWarning && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-200">
                  <p className="font-semibold text-amber-300">Lưu ý giới hạn dung lượng QR</p>
                  <p className="mt-1">{qrWarning}</p>
                </div>
              )
            )}

            {/* Cryptographic Parameters Summary (Unboxed clean metadata) */}
            <div className="space-y-2 border-y border-slate-800/80 py-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Định dạng & Thuật toán</span>
                <span className="font-mono text-slate-200">
                  v{encryptionResult.payload.v} · {encryptionResult.payload.alg}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Salt ngẫu nhiên (128-bit)</span>
                <span className="font-mono text-blue-300">
                  {encryptionResult.metadata.saltHex.slice(0, 16)}…
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">IV ngẫu nhiên (96-bit)</span>
                <span className="font-mono text-indigo-300">
                  {encryptionResult.metadata.ivHex}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Dẫn xuất PBKDF2</span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {encryptionResult.metadata.iterations.toLocaleString('vi-VN')} vòng SHA-256
                </span>
              </div>
            </div>

            {/* Serialized Ciphertext Payload */}
            <div>
              <label
                htmlFor="encrypted-payload-output"
                className="block text-xs font-medium text-slate-400"
              >
                Chuỗi dữ liệu đã mã hóa (đóng gói trong QR)
              </label>
              <textarea
                id="encrypted-payload-output"
                readOnly
                rows={4}
                value={encryptionResult.serializedPayload}
                className="mt-1.5 block w-full rounded-lg border border-slate-800 bg-[#060B18] p-3 font-mono text-xs leading-relaxed text-slate-300 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {qrResult && (
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Tải ảnh QR (PNG)</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyPayload}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span>Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>Sao chép dữ liệu mã hóa</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => onTransferToDecrypt(encryptionResult.serializedPayload)}
              className="inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-200 transition-colors hover:bg-indigo-500/20 hover:text-white"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Chuyển dữ liệu sang tab Giải mã để kiểm tra</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
