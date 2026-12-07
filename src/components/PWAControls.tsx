import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PWAInstallButton({ variant = 'header' }: { variant?: 'header' | 'menu' }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    registerSW({ immediate: true });

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
      return;
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled || !deferredPrompt) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  if (variant === 'menu') {
    return (
      <button
        type="button"
        onClick={() => void handleInstall()}
        className="w-full text-left px-3 py-2 hover:bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center gap-2.5 transition"
        title="Installer MedObs en mode application autonome (PWA)"
      >
        <i className="fa-solid fa-mobile-screen-button text-emerald-600 w-4 text-center shrink-0" />
        <span>Installer l&apos;application (PWA)</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleInstall()}
      className="text-xs bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-300/40 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 font-bold text-white transition touch-btn"
      title="Installer MedObs en mode application autonome (PWA)"
    >
      <i className="fa-solid fa-mobile-screen-button text-emerald-200" />
      <span className="hidden sm:inline">Installer App</span>
    </button>
  );
}

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-3 z-50 px-3 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold shadow-lg flex items-center gap-2 border border-amber-300/50"
    >
      <i className="fa-solid fa-circle-exclamation" />
      <span>Mode hors ligne — Fiches OD, brouillon libre &amp; scores disponibles</span>
    </div>
  );
}
