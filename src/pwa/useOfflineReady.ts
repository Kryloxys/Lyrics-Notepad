import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface OfflineState {
  /** The app, editor and CMU dictionary are cached and will load offline. */
  offlineReady: boolean;
  /** The browser currently reports a network connection. */
  online: boolean;
}

let registered = false;
let readyFlag = false;
const listeners = new Set<(ready: boolean) => void>();

function markReady() {
  readyFlag = true;
  listeners.forEach((fn) => fn(true));
}

function ensureRegistered() {
  if (registered || typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  registered = true;
  registerSW({
    immediate: true,
    onOfflineReady: markReady,
    onRegisteredSW: (_url, registration) => {
      // A worker that is already active means the cache was filled on an earlier visit.
      if (registration?.active) markReady();
    },
  });
}

export function useOfflineReady(): OfflineState {
  const [offlineReady, setOfflineReady] = useState(readyFlag);
  const [online, setOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine !== false
  );

  useEffect(() => {
    ensureRegistered();
    listeners.add(setOfflineReady);
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      listeners.delete(setOfflineReady);
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  return { offlineReady, online };
}
