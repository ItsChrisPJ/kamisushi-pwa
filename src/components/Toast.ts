/**
 * Sistema de notificaciones Toast accesible con región aria-live única.
 */

type ToastTone = 'info' | 'success' | 'warning' | 'error';

let hideTimer: ReturnType<typeof setTimeout> | undefined;

function ensureToastElement(): HTMLElement {
  let toastEl = document.getElementById('app-toast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'app-toast';
    toastEl.className = 'toast-popup';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    toastEl.setAttribute('aria-atomic', 'true');
    document.body.appendChild(toastEl);
  }
  return toastEl;
}

export function hideToast(): void {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = undefined;
  }
  const toastEl = document.getElementById('app-toast');
  toastEl?.classList.remove('is-visible');
}

export function showToast(message: string, tone: ToastTone = 'info'): void {
  const toastEl = ensureToastElement();
  // Un <dialog> modal ocupa la capa superior: fuera de él el aviso queda tapado.
  const host = document.querySelector('dialog[open]') ?? document.body;
  if (toastEl.parentElement !== host) host.appendChild(toastEl);
  toastEl.textContent = message;
  toastEl.dataset.tone = tone;
  toastEl.classList.add('is-visible');

  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2800);
}
