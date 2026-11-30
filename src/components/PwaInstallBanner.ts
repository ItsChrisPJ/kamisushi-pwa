import { BRAND_CONFIG } from '../config/brand.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function mountPwaSupport(): void {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('No se pudo registrar el Service Worker:', err);
      });
    });
  }

  const banner = document.getElementById('pwa-install-banner');
  const installBtn = document.getElementById('pwa-install-btn');
  const dismissBtn = document.getElementById('pwa-dismiss-btn');

  if (!banner) return;

  let deferredPrompt: BeforeInstallPromptEvent | null = null;

  const isDismissed = (() => {
    try {
      return window.localStorage.getItem(BRAND_CONFIG.storageKeys.pwaDismissed) === 'true';
    } catch {
      return false;
    }
  })();

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (isDismissed) return;
    deferredPrompt = event as BeforeInstallPromptEvent;
    banner.hidden = false;
  });

  installBtn?.addEventListener('click', async () => {
    banner.hidden = true;
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  });

  dismissBtn?.addEventListener('click', () => {
    banner.hidden = true;
    try {
      window.localStorage.setItem(BRAND_CONFIG.storageKeys.pwaDismissed, 'true');
    } catch {
      // Ignorar errores de almacenamiento.
    }
  });
}
