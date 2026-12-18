import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const NetworkStatusBanner: React.FC = () => {
  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      className="bg-[#EF4444]/15 border-b border-[#EF4444]/30 px-4 py-2 text-center text-xs font-medium text-[#FCA5A5] flex items-center justify-center gap-2"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span>You are currently offline. Live sync, calls, and chats will resume automatically when reconnected.</span>
    </div>
  );
};
