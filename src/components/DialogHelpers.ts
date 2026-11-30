/**
 * Utilidad para modales y drawers con <dialog closedby="any">.
 * Sigue modern-web-guidance:
 * - light-dismiss-a-dialog: usa closedby="any" + fallback getBoundingClientRect() cuando el navegador no lo soporta.
 * - prevent-page-scroll-under-modal-dialog: NO muta document.body.style.overflow; delega en CSS overscroll-behavior: contain.
 */

export function openModalDialog(dialog: HTMLDialogElement): void {
  if (!dialog.open) {
    dialog.showModal();
  }
  requestAnimationFrame(() => {
    dialog.classList.add('is-open');
  });
}

export function closeModalDialog(dialog: HTMLDialogElement): void {
  if (!dialog.open) return;
  dialog.classList.remove('is-open');
  dialog.close();
}

export function wireDialogLightDismiss(
  dialog: HTMLDialogElement,
  onAfterClose?: () => void,
): void {
  dialog.addEventListener('close', () => {
    dialog.classList.remove('is-open');
    onAfterClose?.();
  });

  // Fallback obligatorio cuando HTMLDialogElement no soporta closedBy nativamente (ej. Safari).
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const surface = dialog.firstElementChild ?? dialog;
      const rect = surface.getBoundingClientRect();
      const clickedInside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;

      if (!clickedInside) {
        closeModalDialog(dialog);
      }
    });
  }
}
