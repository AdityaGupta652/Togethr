import React from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow-[0_8px_24px_rgba(139,92,246,0.28)] hover:brightness-110 active:scale-[0.98]',
  secondary:
    'bg-[#191F30] text-white border border-white/[0.08] hover:bg-[#212940] active:scale-[0.98]',
  outline:
    'bg-transparent text-white border border-white/15 hover:bg-white/[0.06] active:scale-[0.98]',
  ghost:
    'bg-transparent text-[#A1A1AA] hover:text-white hover:bg-white/[0.06] active:scale-[0.98]',
  danger:
    'bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 hover:bg-[#EF4444]/25 active:scale-[0.98]',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 py-1.5 text-xs font-medium rounded-xl gap-1.5',
  md: 'min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-xl gap-2',
  lg: 'min-h-[48px] px-5 py-3 text-sm font-semibold rounded-2xl gap-2.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className = '',
  children,
  ...props
}) => {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]/70 disabled:opacity-50 disabled:pointer-events-none ${variantStyles[variant]} ${sizeStyles[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
};
