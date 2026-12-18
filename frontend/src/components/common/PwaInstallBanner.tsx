import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { Button } from './Button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const PwaInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem('togethr_pwa_dismissed') === '1',
  );

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#8B5CF6]/35 bg-[#191F30] px-4 py-3">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#8B5CF6]/20 text-[#C4B5FD]">
          <Download className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-bold text-white">Install TOGETHR App</p>
          <p className="text-[11px] text-[#A1A1AA]">
            Add TOGETHR to your home screen for fullscreen playback &amp; instant notifications.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={handleInstall}>
          Install
        </Button>
        <button
          type="button"
          aria-label="Dismiss install banner"
          onClick={() => {
            localStorage.setItem('togethr_pwa_dismissed', '1');
            setDismissed(true);
          }}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
