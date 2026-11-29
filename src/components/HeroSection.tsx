import { Lock, ScanLine } from 'lucide-react';

interface HeroSectionProps {
  onSelectMode: (mode: 'encrypt' | 'decrypt') => void;
}

const FLOW_STEPS = [
  { index: '01', label: 'Thông điệp gốc (UTF-8)', detail: 'Văn bản đầu vào xử lý cục bộ' },
  { index: '02', label: 'Salt 128-bit & IV 96-bit', detail: 'Sinh mới bằng CSPRNG mỗi phiên' },
  { index: '03', label: 'PBKDF2-HMAC-SHA256', detail: 'Dẫn xuất khóa AES 256-bit' },
  { index: '04', label: 'AES-256-GCM + QR Code', detail: 'Mã hóa kèm thẻ xác thực 128-bit' },
  { index: '05', label: 'Quét QR & Xác thực GCM', detail: 'Khôi phục nguyên vẹn thông điệp' },
];

export function HeroSection({ onSelectMode }: HeroSectionProps) {
  const handleAction = (mode: 'encrypt' | 'decrypt') => {
    onSelectMode(mode);
    const workspace = document.getElementById('cong-cu');
    workspace?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section id="trang-chu" className="relative overflow-hidden border-b border-slate-800/80">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left column: Value proposition and primary actions */}
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-sm font-medium tracking-wide text-blue-400">
              Mã hóa xác thực đầu cuối trên trình duyệt · Web Crypto API
            </p>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[3.15rem] lg:leading-[1.12]">
              Giải mã thông điệp qua mã QR bằng AES-256-GCM
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Chuyển đổi thông điệp văn bản thành mã QR được bảo vệ bằng mật mã chuẩn quân sự
              AES-256-GCM kết hợp dẫn xuất khóa PBKDF2-HMAC-SHA256. Người nhận chỉ cần quét mã bằng
              camera hoặc tải ảnh QR và nhập đúng khóa bí mật để xác thực và khôi phục nội dung gốc.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => handleAction('encrypt')}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B18]"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>Mã hóa thông điệp</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction('decrypt')}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-6 py-3 text-sm font-semibold text-indigo-200 transition-colors hover:border-indigo-400/70 hover:bg-indigo-500/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B18]"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                <span>Giải mã thông điệp</span>
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-slate-800/80 pt-6 text-xs font-medium text-slate-400">
              <span>Khóa AES-256-GCM</span>
              <span aria-hidden="true">·</span>
              <span>Salt ngẫu nhiên 128-bit</span>
              <span aria-hidden="true">·</span>
              <span>IV chuẩn 96-bit</span>
              <span aria-hidden="true">·</span>
              <span>Không gửi dữ liệu lên máy chủ</span>
            </div>
          </div>

          {/* Right column: Clean cryptographic pipeline overview (no logos or graphic emblems) */}
          <div className="flex flex-col lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-xl border border-slate-800 bg-[#0B1224] p-6">
              <div>
                <p className="text-xs font-semibold text-blue-400">
                  Chu trình xử lý mật mã khép kín
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Mọi thao tác dẫn xuất khóa, mã hóa, tạo mã QR và xác thực toàn vẹn đều chạy trực
                  tiếp trong bộ nhớ trình duyệt.
                </p>

                <ol className="mt-5 divide-y divide-slate-800/80 border-y border-slate-800/80">
                  {FLOW_STEPS.map((item) => (
                    <li
                      key={item.index}
                      className="flex items-baseline justify-between gap-4 py-3 text-xs"
                    >
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono font-semibold text-blue-400 tabular-nums">
                          {item.index}
                        </span>
                        <span className="font-semibold text-slate-100">{item.label}</span>
                      </div>
                      <span className="text-right text-slate-400">{item.detail}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 text-xs text-slate-400">
                <span>Định dạng gói dữ liệu</span>
                <span className="font-mono text-indigo-300">JSON v1 · AEAD 128-bit Tag</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column cryptographic specification strip below hero split */}
        <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-800/80 bg-slate-800/60 sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-[#0B1224] p-5">
            <p className="text-xs font-medium text-slate-400">Thuật toán lõi</p>
            <p className="mt-1 font-mono text-base font-semibold text-white">AES-256-GCM</p>
            <p className="mt-1 text-xs text-slate-400">
              Mã hóa đối xứng kèm thẻ xác thực toàn vẹn 128-bit.
            </p>
          </div>

          <div className="bg-[#0B1224] p-5">
            <p className="text-xs font-medium text-slate-400">Dẫn xuất khóa</p>
            <p className="mt-1 font-mono text-base font-semibold text-white">PBKDF2-SHA256</p>
            <p className="mt-1 text-xs text-slate-400">
              Chuyển mật khẩu thành khóa 256-bit qua hàng trăm nghìn vòng băm.
            </p>
          </div>

          <div className="bg-[#0B1224] p-5">
            <p className="text-xs font-medium text-slate-400">Ngẫu nhiên hóa mỗi phiên</p>
            <p className="mt-1 font-mono text-base font-semibold text-white tabular-nums">
              128-bit Salt / 96-bit IV
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Sinh mới bằng CSPRNG giúp cùng một tin nhắn cho ra bản mã khác nhau.
            </p>
          </div>

          <div className="bg-[#0B1224] p-5">
            <p className="text-xs font-medium text-slate-400">Kiến trúc quyền riêng tư</p>
            <p className="mt-1 font-mono text-base font-semibold text-white">100% Client-Side</p>
            <p className="mt-1 text-xs text-slate-400">
              Xử lý trực tiếp trên trình duyệt, tuyệt đối không lưu khóa bí mật.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
