import { BrandLogo } from './BrandLogo';

export function Footer() {
  return (
    <footer className="bg-[#060B18] py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-slate-800/80 pb-8 md:flex-row md:items-center">
          <div>
            <a
              href="#trang-chu"
              aria-label="AES QR SECURITY"
              className="inline-flex items-center transition-opacity hover:opacity-90"
            >
              <BrandLogo variant="footer" className="h-9 w-9" />
            </a>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-slate-400">
              Hệ thống mã hóa và giải mã thông điệp qua mã QR bằng AES-256-GCM và PBKDF2-HMAC-SHA256
              hoạt động 100% cục bộ trên trình duyệt.
            </p>
          </div>

          <nav
            aria-label="Liên kết chân trang"
            className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-400"
          >
            <a href="#trang-chu" className="transition-colors hover:text-white">
              Trang chủ
            </a>
            <a href="#cong-cu" className="transition-colors hover:text-white">
              Mã hóa & Giải mã
            </a>
            <a href="#quy-trinh" className="transition-colors hover:text-white">
              Quy trình AES
            </a>
            <a href="#lich-su" className="transition-colors hover:text-white">
              Lịch sử
            </a>
            <a href="#huong-dan" className="transition-colors hover:text-white">
              Hướng dẫn
            </a>
            <a href="#kiem-thu" className="transition-colors hover:text-white">
              Kiểm thử
            </a>
          </nav>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-2 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} AES QR SECURITY. Giải mã thông điệp qua mã QR bằng AES.</p>
          <p>Web Crypto API · AES-256-GCM · Zero-Server Privacy</p>
        </div>
      </div>
    </footer>
  );
}
