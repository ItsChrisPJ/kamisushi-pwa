import type { CartStore } from '../state/cart-store.ts';
import type { MenuItem } from '../types/domain.ts';
import { formatCLP } from '../utils/format.ts';
import { closeModalDialog, openModalDialog, wireDialogLightDismiss } from './DialogHelpers.ts';
import { showToast } from './Toast.ts';

export function mountProductModal(cartStore: CartStore): (item: MenuItem) => void {
  const dialog = document.getElementById('product-modal-overlay') as HTMLDialogElement | null;
  const closeBtn = document.getElementById('close-product-modal-btn');
  const addBtn = document.getElementById('product-modal-add-btn');
  const imgEl = document.getElementById('product-modal-img') as HTMLImageElement | null;
  const titleEl = document.getElementById('product-modal-title');
  const descEl = document.getElementById('product-modal-desc');
  const badgeEl = document.getElementById('product-modal-badge');
  const priceEl = document.getElementById('product-modal-price');

  let currentItem: MenuItem | null = null;

  if (dialog) {
    wireDialogLightDismiss(dialog, () => {
      currentItem = null;
    });
  }

  closeBtn?.addEventListener('click', () => {
    if (dialog) closeModalDialog(dialog);
  });

  addBtn?.addEventListener('click', () => {
    if (!currentItem || !dialog) return;
    cartStore.addItem(currentItem);
    showToast(`Agregado al pedido: ${currentItem.title}`, 'success');
    closeModalDialog(dialog);
  });

  return (item: MenuItem) => {
    currentItem = item;
    if (imgEl) {
      imgEl.src = item.img;
      imgEl.alt = item.title;
    }
    if (titleEl) titleEl.textContent = item.title;
    if (descEl) descEl.textContent = item.desc;
    if (priceEl) priceEl.textContent = formatCLP(item.price);

    if (badgeEl) {
      if (item.badge) {
        badgeEl.hidden = false;
        badgeEl.className = `card-badge inline-badge ${item.badgeType ?? ''}`;
        badgeEl.textContent = item.badge;
      } else {
        badgeEl.hidden = true;
      }
    }

    if (dialog) openModalDialog(dialog);
  };
}
