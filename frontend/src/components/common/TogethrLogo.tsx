import React from 'react';

interface TogethrLogoProps {
  variant?: 'full' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: { icon: 28, text: 'text-base' },
  md: { icon: 34, text: 'text-lg' },
  lg: { icon: 42, text: 'text-2xl' },
};

/**
 * Brand mark for TOGETHR: two interlocking circular lenses converging on a shared play prism.
 */
export const TogethrLogo: React.FC<TogethrLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
}) => {
  const { icon, text } = sizeMap[size];

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="logo-bg" x1="8" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D2438" />
            <stop offset="100%" stopColor="#0E121E" />
          </linearGradient>
          <linearGradient id="logo-ring-a" x1="12" y1="14" x2="40" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
          <linearGradient id="logo-ring-b" x1="24" y1="14" x2="52" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C4B5FD" />
            <stop offset="100%" stopColor="#818CF8" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill="url(#logo-bg)"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1.5"
        />
        <circle cx="25" cy="32" r="12.5" stroke="url(#logo-ring-a)" strokeWidth="4.5" />
        <circle cx="39" cy="32" r="12.5" stroke="url(#logo-ring-b)" strokeWidth="4.5" strokeOpacity="0.92" />
        <path d="M30.5 26.5L38 32L30.5 37.5V26.5Z" fill="#FFFFFF" />
      </svg>

      {variant === 'full' && (
        <div className="flex flex-col leading-none">
          <span className={`font-display font-extrabold tracking-tight text-white ${text}`}>
            TOGETHR
          </span>
        </div>
      )}
    </div>
  );
};
