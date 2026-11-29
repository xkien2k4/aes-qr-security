import { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  FileText,
  KeyRound,
  Lock,
  QrCode,
  ScanLine,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import type { PipelineTelemetry } from '../types/crypto';

interface PipelineSimulatorProps {
  telemetry: PipelineTelemetry;
}

interface StageDefinition {
  step: number;
  phase: 'Mã hóa & Tạo QR' | 'Quét & Giải mã';
  title: string;
  shortDesc: string;
  technicalDetail: string;
  icon: typeof FileText;
}

const PIPELINE_STAGES: StageDefinition[] = [
  {
    step: 1,
    phase: 'Mã hóa & Tạo QR',
    title: '01. Thông điệp gốc',
    shortDesc: 'Văn bản UTF-8 đầu vào được kiểm tra tính hợp lệ trên trình duyệt.',
    technicalDetail:
      'Văn bản (hỗ trợ đầy đủ tiếng Việt UTF-8) được mã hóa sang mảng byte bằng TextEncoder. Dữ liệu không rời khỏi bộ nhớ trình duyệt.',
    icon: FileText,
  },
  {
    step: 2,
    phase: 'Mã hóa & Tạo QR',
    title: '02. Sinh Salt & IV ngẫu nhiên',
    shortDesc: 'Tạo Salt 128-bit và IV 96-bit mới hoàn toàn bằng CSPRNG.',
    technicalDetail:
      'window.crypto.getRandomValues sinh ngẫu nhiên 16 byte Salt và 12 byte IV. Nhờ đó cùng một thông điệp và mật khẩu luôn tạo ra bản mã khác nhau.',
    icon: Cpu,
  },
  {
    step: 3,
    phase: 'Mã hóa & Tạo QR',
    title: '03. Dẫn xuất khóa PBKDF2',
    shortDesc: 'PBKDF2-HMAC-SHA256 chuyển mật khẩu + Salt thành khóa AES 256-bit.',
    technicalDetail:
      'Tuyệt đối không dùng mật khẩu trực tiếp làm khóa AES. Hàm PBKDF2 lặp 100.000–600.000 vòng SHA-256 giúp làm chậm tối đa tấn công dò mật khẩu brute-force.',
    icon: KeyRound,
  },
  {
    step: 4,
    phase: 'Mã hóa & Tạo QR',
    title: '04. Mã hóa AES-256-GCM',
    shortDesc: 'Tạo Ciphertext cùng thẻ xác thực GCM Authentication Tag 128-bit.',
    technicalDetail:
      'Thuật toán AEAD AES-256-GCM đồng thời mã hóa bí mật nội dung và sinh thẻ xác thực 16 byte gắn liền với bản mã để chống sửa đổi dữ liệu.',
    icon: Lock,
  },
  {
    step: 5,
    phase: 'Mã hóa & Tạo QR',
    title: '05. Đóng gói & Tạo mã QR',
    shortDesc: 'Đóng gói phiên bản v1, thuật toán, Salt, IV, Ciphertext thành ảnh QR.',
    technicalDetail:
      'Gói JSON có phiên bản (v: 1) giúp tương thích nâng cấp sau này, sau đó được chuyển đổi thành ma trận QR có cơ chế sửa lỗi Reed-Solomon và xuất file PNG.',
    icon: QrCode,
  },
  {
    step: 6,
    phase: 'Quét & Giải mã',
    title: '06. Quét mã QR',
    shortDesc: 'Đọc dữ liệu bằng camera trực tiếp hoặc tải ảnh PNG/JPG.',
    technicalDetail:
      'Module html5-qrcode và jsQR trích xuất chuỗi JSON từ ảnh QR, sau đó kiểm tra chặt chẽ cấu trúc trường dữ liệu, độ dài Salt (>=128-bit) và IV (96-bit).',
    icon: ScanLine,
  },
  {
    step: 7,
    phase: 'Quét & Giải mã',
    title: '07. Nhập khóa & Tái tạo AES-256',
    shortDesc: 'Dẫn xuất lại khóa AES-256 từ mật khẩu người nhận và Salt trong QR.',
    technicalDetail:
      'Sử dụng đúng số vòng lặp (iter) và giá trị Salt lưu trong mã QR để tái tạo khóa AES-256 không thể trích xuất ngay trong Web Crypto API.',
    icon: Unlock,
  },
  {
    step: 8,
    phase: 'Quét & Giải mã',
    title: '08. Xác thực GCM & Khôi phục',
    shortDesc: 'Kiểm tra GCM Tag 128-bit trước khi hiển thị thông điệp ban đầu.',
    technicalDetail:
      'Nếu mật khẩu sai hoặc chỉ 1 bit trong Ciphertext/IV bị thay đổi, GCM Tag lập tức từ chối và báo lỗi; tuyệt đối không hiển thị dữ liệu sai lệch.',
    icon: ShieldCheck,
  },
];

export function PipelineSimulator({ telemetry }: PipelineSimulatorProps) {
  const [selectedStep, setSelectedStep] = useState<number>(1);
  const inspected = PIPELINE_STAGES.find((s) => s.step === selectedStep) ?? PIPELINE_STAGES[0];

  const getStageStatus = (step: number): 'completed' | 'active' | 'idle' => {
    if (telemetry.mode === 'idle' || telemetry.activeStage === 0) return 'idle';
    if (step < telemetry.activeStage) return 'completed';
    if (step === telemetry.activeStage) return 'active';
    return 'idle';
  };

  return (
    <section id="quy-trinh" className="border-b border-slate-800/80 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-blue-400">Mô phỏng kiến trúc mật mã</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Quy trình 8 bước mã hóa & giải mã AES-256-GCM qua QR
            </h2>
          </div>

          <p className="text-xs font-medium text-slate-400 tabular-nums">
            {telemetry.mode === 'encrypt' && telemetry.durationMs
              ? `Phiên gần nhất: Mã hóa xong trong ${telemetry.durationMs} ms · ${telemetry.payloadBytes?.toLocaleString('vi-VN')} byte`
              : telemetry.mode === 'decrypt' && telemetry.verified
                ? `Phiên gần nhất: Giải mã & xác thực GCM thành công trong ${telemetry.durationMs} ms`
                : 'Chọn từng bước bên dưới để xem chi tiết cơ chế kỹ thuật'}
          </p>
        </div>

        {/* 8-Step Interactive Grid */}
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STAGES.map((stage) => {
            const Icon = stage.icon;
            const status = getStageStatus(stage.step);
            const isSelected = selectedStep === stage.step;

            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => setSelectedStep(stage.step)}
                className={`group flex cursor-pointer flex-col rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-blue-500/70 bg-blue-950/25'
                    : status === 'completed' || status === 'active'
                      ? 'border-emerald-500/35 bg-[#0B1224]'
                      : 'border-slate-800/90 bg-[#0B1224] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-400">{stage.phase}</span>
                  {status === 'completed' || status === 'active' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
                  )}
                </div>

                <h3 className="mt-2.5 text-sm font-semibold text-white">{stage.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{stage.shortDesc}</p>
              </button>
            );
          })}
        </div>

        {/* Technical Inspector Panel for Selected Step + Live Telemetry Values */}
        <div className="mt-6 rounded-xl border border-slate-800 bg-[#0B1224] p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-medium text-blue-400">
                Chi tiết kỹ thuật · {inspected.phase}
              </p>
              <h3 className="mt-1 text-lg font-semibold text-white">{inspected.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {inspected.technicalDetail}
              </p>
            </div>

            <div className="border-t border-slate-800 pt-4 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <p className="text-xs font-medium text-slate-400">
                Thông số phiên thực thi gần nhất (không chứa mật khẩu)
              </p>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">Thuật toán & KDF</dt>
                  <dd className="font-mono text-slate-200">AES-256-GCM · PBKDF2-SHA256</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">Salt ngẫu nhiên (Hex)</dt>
                  <dd className="font-mono text-blue-300">
                    {telemetry.saltHex ? `${telemetry.saltHex.slice(0, 16)}…` : 'Chờ thực thi mã hóa'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">IV 96-bit (Hex)</dt>
                  <dd className="font-mono text-indigo-300">
                    {telemetry.ivHex ? telemetry.ivHex : 'Chờ thực thi mã hóa'}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-400">Số vòng PBKDF2</dt>
                  <dd className="font-mono text-slate-200 tabular-nums">
                    {telemetry.iterations
                      ? `${telemetry.iterations.toLocaleString('vi-VN')} vòng`
                      : '250.000 vòng (mặc định)'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
