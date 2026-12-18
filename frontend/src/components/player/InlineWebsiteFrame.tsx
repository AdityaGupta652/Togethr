import React from 'react';
import { resolveInlineViewerTarget } from '@/utils/embedUrl';

interface InlineWebsiteFrameProps {
  url: string;
  title: string;
  frameKey?: string | number;
  className?: string;
}

export const InlineWebsiteFrame: React.FC<InlineWebsiteFrameProps> = ({
  url,
  title,
  frameKey,
  className = 'h-[60vh]',
}) => {
  const target = resolveInlineViewerTarget(url);

  if (target.kind === 'video') {
    return (
      <div className={`overflow-hidden rounded-xl border border-white/10 bg-black ${className}`}>
        <video
          key={frameKey ?? target.src}
          src={target.src}
          controls
          playsInline
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-xl border border-white/10 bg-[#0B0D14] ${className}`}>
      <iframe
        key={frameKey ?? target.src}
        src={target.src}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen; web-share"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        className="h-full w-full border-0 bg-white"
      />
    </div>
  );
};
