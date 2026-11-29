interface BrandLogoProps {
  variant?: 'header' | 'footer';
  className?: string;
}

/**
 * Custom geometric Cyber Security vector logo combining
 * a security shield silhouette, QR finder matrix, and central AES keyhole.
 */
export function BrandLogo({ variant = 'header', className = 'h-9 w-9' }: BrandLogoProps) {
  const gradPrimaryId = `aes-qr-grad-primary-${variant}`;
  const gradBgId = `aes-qr-grad-bg-${variant}`;

  return (
    <svg
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="AES QR SECURITY"
      className={className}
    >
      <title>AES QR SECURITY</title>
      <defs>
        <linearGradient id={gradPrimaryId} x1="4" y1="4" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id={gradBgId} x1="22" y1="2" x2="22" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#122143" />
          <stop offset="100%" stopColor="#091024" />
        </linearGradient>
      </defs>

      {/* Outer precision security shield */}
      <path
        d="M22 2.5L38 8.8V21.5C38 31.3 31.3 38.4 22 41.5C12.7 38.4 6 31.3 6 21.5V8.8L22 2.5Z"
        fill={`url(#${gradBgId})`}
        stroke={`url(#${gradPrimaryId})`}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Inner QR finder corner: Top-Left */}
      <rect x="12.5" y="12.5" width="7" height="7" rx="1.4" stroke="#93C5FD" strokeWidth="1.6" />
      <rect x="14.9" y="14.9" width="2.2" height="2.2" rx="0.5" fill="#EFF6FF" />

      {/* Inner QR finder corner: Top-Right */}
      <rect x="24.5" y="12.5" width="7" height="7" rx="1.4" stroke="#93C5FD" strokeWidth="1.6" />
      <rect x="26.9" y="14.9" width="2.2" height="2.2" rx="0.5" fill="#EFF6FF" />

      {/* Inner QR finder corner: Bottom-Left */}
      <rect x="12.5" y="23.5" width="7" height="7" rx="1.4" stroke="#A5B4FC" strokeWidth="1.6" />
      <rect x="14.9" y="25.9" width="2.2" height="2.2" rx="0.5" fill="#EFF6FF" />

      {/* Bottom-Right integrated AES lock module */}
      <rect
        x="24.5"
        y="24.5"
        width="7"
        height="6"
        rx="1.3"
        fill={`url(#${gradPrimaryId})`}
      />
      <path
        d="M26.2 24.5V23.2C26.2 22.2 27 21.4 28 21.4C29 21.4 29.8 22.2 29.8 23.2V24.5"
        stroke="#C7D2FE"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="28" cy="27.4" r="1" fill="#FFFFFF" />
    </svg>
  );
}
