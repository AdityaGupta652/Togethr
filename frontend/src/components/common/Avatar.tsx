import React from 'react';

interface AvatarProps {
  initials: string;
  colorClass?: string;
  src?: string;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  status?: 'online' | 'watching' | 'in_call' | 'offline';
  className?: string;
}

const sizeClasses = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-16 w-16 text-xl',
};

const statusRing = {
  online: 'bg-[#22C55E]',
  watching: 'bg-[#8B5CF6]',
  in_call: 'bg-[#6366F1]',
  offline: 'bg-[#71717A]',
};

export const Avatar: React.FC<AvatarProps> = ({
  initials,
  colorClass = 'from-[#8B5CF6] to-[#6366F1]',
  src,
  alt = 'User avatar',
  size = 'md',
  status,
  className = '',
}) => {
  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src ? (
        <img
          src={src}
          alt={alt}
          className={`${sizeClasses[size]} rounded-full object-cover ring-1 ring-white/15`}
        />
      ) : (
        <div
          className={`${sizeClasses[size]} flex items-center justify-center rounded-full bg-gradient-to-br ${colorClass} font-semibold text-white ring-1 ring-white/15`}
        >
          {initials}
        </div>
      )}
      {status && (
        <span
          aria-label={`Status: ${status}`}
          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-[#0B0D14] ${statusRing[status]}`}
        />
      )}
    </div>
  );
};
