import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  onSelectWorkspaceTab: (tab: 'encrypt' | 'decrypt') => void;
}

const NAV_LINKS = [
  { href: '#trang-chu', label: 'Trang chủ' },
  { href: '#cong-cu', label: 'Mã hóa & Giải mã' },
  { href: '#quy-trinh', label: 'Quy trình AES' },
  { href: '#lich-su', label: 'Lịch sử' },
  { href: '#huong-dan', label: 'Hướng dẫn' },
];

export function Header({ onSelectWorkspaceTab }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleStartEncrypt = () => {
    setMobileOpen(false);
    onSelectWorkspaceTab('encrypt');
    const el = document.getElementById('cong-cu');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#060B18]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Logo */}
        <a
          href="#trang-chu"
          aria-label="AES QR SECURITY"
          className="inline-flex shrink-0 items-center transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B18]"
        >
          <BrandLogo variant="header" className="h-10 w-10" />
        </a>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="shrink-0 whitespace-nowrap text-sm font-medium text-slate-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B18]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile toggle */}
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={handleStartEncrypt}
            className="hidden shrink-0 cursor-pointer whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060B18] sm:inline-flex"
          >
            Bắt đầu mã hóa
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-800 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-800/80 bg-[#0B1224] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Điều hướng di động">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800/60 hover:text-white"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={handleStartEncrypt}
              className="mt-2 w-full cursor-pointer rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Bắt đầu mã hóa
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
