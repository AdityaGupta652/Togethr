import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  elevated?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const padMap = {
  none: '',
  sm: 'p-3.5',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

export const Card: React.FC<CardProps> = ({
  interactive = false,
  elevated = false,
  padding = 'md',
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`rounded-[18px] border border-white/[0.06] ${
        elevated ? 'bg-[#1E2538]' : 'bg-[#191F30]'
      } ${
        interactive
          ? 'cursor-pointer transition-all duration-200 hover:border-[#8B5CF6]/40 hover:bg-[#1E263B] hover:-translate-y-0.5 active:scale-[0.99]'
          : ''
      } ${padMap[padding]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
