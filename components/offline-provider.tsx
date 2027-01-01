'use client';

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { Button } from './ui/button';
import { Card } from './ui/card';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Status = 'Preparing offline access…' | 'Ready for offline use' | 'Offline setup failed. Reopen Trackr online to retry.' | 'Offline access requires a supported browser and HTTPS or localhost.' | 'Offline access is enabled in production builds.';
const OfflineContext = createContext<{ status: Status; installed: boolean; install?: () => void }>({
  status: 'Preparing offline access…', installed: false,
});

export function OfflineProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('Preparing offline access…');
  const [offline, setOffline] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent>();
  useEffect(() => {
    const connection = () => setOffline(!navigator.onLine);
    const installedApp = () => { setInstalled(true); setPrompt(undefined); };
    const available = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    };
    // Use cached document navigations when the Next router cannot fetch an RSC payload.
    const navigate = (event: MouseEvent) => {
      if (navigator.onLine || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
      const link = event.target.closest('a');
      if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return;
      event.preventDefault();
      window.location.assign(link.href);
    };
    connection();
    setInstalled(matchMedia('(display-mode: standalone)').matches ||
      !!(navigator as Navigator & { standalone?: boolean }).standalone);
    window.addEventListener('online', connection);
    window.addEventListener('offline', connection);
    window.addEventListener('beforeinstallprompt', available);
    window.addEventListener('appinstalled', installedApp);
    document.addEventListener('click', navigate, true);

    if (process.env.NODE_ENV !== 'production') {
      setStatus('Offline access is enabled in production builds.');
    } else if (!('serviceWorker' in navigator)) {
      setStatus('Offline access requires a supported browser and HTTPS or localhost.');
    } else {
      const failed = () => setStatus('Offline setup failed. Reopen Trackr online to retry.');
      navigator.serviceWorker.register('/sw.js?v=' + process.env.NEXT_PUBLIC_TRACKR_BUILD, { updateViaCache: 'none' })
        .then(registration => {
          const worker = registration.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'redundant' && !registration.active) failed();
          });
          return navigator.serviceWorker.ready;
        })
        .then(() => setStatus('Ready for offline use'))
        .catch(failed);
    }
    return () => {
      window.removeEventListener('online', connection);
      window.removeEventListener('offline', connection);
      window.removeEventListener('beforeinstallprompt', available);
      window.removeEventListener('appinstalled', installedApp);
      document.removeEventListener('click', navigate, true);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    setPrompt(undefined);
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === 'accepted') setInstalled(true);
  }

  return (
    <OfflineContext.Provider value={{ status, installed, install: prompt ? install : undefined }}>
      {offline && <p role="status" className="flex items-center justify-center gap-2 bg-blue-950 p-2 text-xs text-blue-200">
        <WifiOff className="size-4" /> Offline · Changes stay on this device
      </p>}
      {children}
    </OfflineContext.Provider>
  );
}

export function InstallSettings() {
  const { status, installed, install } = useContext(OfflineContext);
  return (
    <Card className="flex flex-wrap items-start justify-between gap-4 p-4 sm:flex-row sm:p-6">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Trackr on this device</h2>
        <p role="status" className="text-sm text-blue-300">{status}</p>
        <p className="text-xs text-zinc-400">{installed ? 'Trackr is installed.' : install
          ? 'Launch Trackr directly from your home screen or desktop.'
          : 'Use Install app in your browser menu when available. On iPhone or iPad, use Share → Add to Home Screen.'}</p>
      </div>
      {!installed && install && <Button onClick={install}><Download />Install Trackr</Button>}
    </Card>
  );
}
