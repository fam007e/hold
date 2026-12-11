interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 28, className }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hold-brand-bg" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="hold-brand-gem" x1="24" y1="14" x2="40" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#c4b5fd" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#hold-brand-bg)" />
      <circle cx="32" cy="24" r="12" fill="rgba(255,255,255,0.10)" />

      <path d="M32 14L40 22.5L32 33L24 22.5L32 14Z" fill="url(#hold-brand-gem)" />
      <path
        d="M32 14V33M24 22.5H40"
        stroke="#6366f1"
        strokeOpacity="0.35"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      <path
        d="M14 31C14 37.5 18.5 43.5 26 46.5L30.5 48.2"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 31C14 28.5 16.5 27.5 18.2 29.2L23.5 34.5"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <path
        d="M50 31C50 37.5 45.5 43.5 38 46.5L33.5 48.2"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M50 31C50 28.5 47.5 27.5 45.8 29.2L40.5 34.5"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
