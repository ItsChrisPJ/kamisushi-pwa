import { BRAND_CONFIG } from '../config/brand.ts';
import {
  UNVERIFIED_TRANSFER_USER_MESSAGE,
  getActiveBranches,
  renderGroupedBranchOptionsHtml,
} from '../config/branches.ts';
import { BASE_SAUCE_OPTIONS, OFFICIAL_EXTRA_SAUCES } from '../config/menu.ts';
import {
  createIdleDeliveryQuote,
  quoteDeliveryForAddress,
  recalculateDeliveryQuoteForSubtotal,
  searchChileAddresses,
} from '../services/delivery.ts';
import {
  PLACEHOLDER_BRANCH_WARNING,
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  validateOrderPayload,
} from '../services/order-message.ts';
import type { AppStore } from '../state/app-store.ts';
import type { CartStore } from '../state/cart-store.ts';
import type {
  BaseSaucePreference,
  BranchSelectionSource,
  DeliveryMethod,
  PaymentMethod,
} from '../types/domain.ts';
import { formatCLP } from '../utils/format.ts';
import { escapeHtml } from '../utils/sanitize.ts';
import { closeModalDialog, openModalDialog, wireDialogLightDismiss } from './DialogHelpers.ts';
import { initAccessibleValidation, setFieldError } from './FormValidation.ts';
import { iconMarkup } from './icons.ts';
import { showToast } from './Toast.ts';

/** Texto para el cliente; el que recibe la sucursal vive en order-message.ts. */
const BRANCH_SOURCE_HINTS: Record<BranchSelectionSource, string> = {
  geolocation: 'Detectada según tu ubicación',
  manual: 'Elegida por ti',
  default: 'Preseleccionada: confírmala o detecta la más cercana',
};

export function mountCartDrawer(appStore: AppStore, cartStore: CartStore): void {
  const dialog = document.getElementById('cart-overlay') as HTMLDialogElement | null;
  const openBtns = document.querySelectorAll<HTMLElement>('.open-cart-btn');
  const closeBtn = document.getElementById('close-cart-btn');

  const countBadges = document.querySelectorAll<HTMLElement>('.cart-count');
  const itemsContainer = document.getElementById('cart-items-container');
  const saucesBadgeEl = document.getElementById('cart-sauces-badge');
  const baseSauceSelect = document.getElementById('base-sauce-select') as HTMLSelectElement | null;
  const extraSaucesTotalEl = document.getElementById('cart-extra-sauces-total');
  const extraSaucesListEl = document.getElementById('cart-extra-sauces-list');
  const saucesSummaryRowEl = document.getElementById('cart-sauces-summary-row');
  const saucesSubtotalEl = document.getElementById('cart-sauces-subtotal');
  const cartForm = document.getElementById('cart-checkout-form') as HTMLFormElement | null;

  const cartBranchSelect = document.getElementById('cart-branch-select') as HTMLSelectElement | null;
  const pickupBranchAddressEl = document.getElementById('pickup-branch-address');
  const branchDestinationEl = document.getElementById('cart-branch-destination');

  const deliveryRadios = document.querySelectorAll<HTMLInputElement>('input[name="delivery-method"]');
  const addressContainer = document.getElementById('address-input-container');
  const addressNotesGroup = document.getElementById('address-notes-group');
  const addressInput = document.getElementById('delivery-address') as HTMLInputElement | null;
  const suggestionsBox = document.getElementById('address-suggestions');
  const costIndicator = document.getElementById('delivery-cost-indicator');

  const paymentSelect = document.getElementById('payment-method') as HTMLSelectElement | null;
  const transferBox = document.getElementById('transfer-info-box');
  const transferDetailsEl = document.getElementById('transfer-details-list');
  const copyTransferBtn = document.getElementById('copy-transfer-btn') as HTMLButtonElement | null;
  const transferNoteEl = transferBox?.querySelector<HTMLElement>('.transfer-note') ?? null;

  const customerNameInput = document.getElementById('customer-name') as HTMLInputElement | null;
  const addressNotesInput = document.getElementById('customer-address-notes') as HTMLInputElement | null;

  const subtotalEl = document.getElementById('cart-subtotal');
  const deliveryEl = document.getElementById('cart-delivery');
  const totalEl = document.getElementById('cart-total');
  const placeholderWarningEl = document.getElementById('cart-placeholder-warning');

  const sendWhatsappBtn = document.getElementById('btn-send-whatsapp') as HTMLButtonElement | null;
  const copyOrderBtn = document.getElementById('btn-copy-order') as HTMLButtonElement | null;

  if (!dialog) return;

  if (cartForm) {
    initAccessibleValidation(cartForm);
  }

  wireDialogLightDismiss(dialog);

  openBtns.forEach((btn) => {
    btn.addEventListener('click', () => openModalDialog(dialog));
  });

  closeBtn?.addEventListener('click', () => closeModalDialog(dialog));

  // Poblar selector rápido de sucursal dentro del carrito (agrupado por Ciudad / Zona)
  if (cartBranchSelect) {
    const branches = getActiveBranches();
    cartBranchSelect.innerHTML = renderGroupedBranchOptionsHtml(branches);

    // La recotización la dispara render() al ver cambiar la sucursal, venga de donde venga.
    cartBranchSelect.addEventListener('change', () => {
      const chosen = appStore.selectBranch(cartBranchSelect.value, 'manual');
      showToast(`Pedido asignado a ${chosen.shortName}`, 'info');
    });
  }

  // AbortControllers para cancelar búsquedas o cotizaciones obsoletas
  let searchAbortController: AbortController | null = null;
  let quoteAbortController: AbortController | null = null;
  let searchDebounceTimer: ReturnType<typeof setTimeout> | undefined;

  const recalculateDeliveryForCurrentAddress = async () => {
    const state = appStore.getState();
    if (state.deliveryMethod !== 'delivery' || !state.selectedAddressCoords) return;

    quoteAbortController?.abort();
    quoteAbortController = new AbortController();
    const { signal } = quoteAbortController;

    const branch = appStore.getSelectedBranch();

    appStore.setDeliveryQuote({
      status: 'calculating',
      distanceKm: null,
      distanceMeters: null,
      cost: 0,
      source: 'none',
      message: `Calculando despacho desde ${branch.shortName}...`,
    });

    try {
      const quote = await quoteDeliveryForAddress(
        state.selectedAddressCoords,
        branch,
        () => cartStore.getSummary().subtotal,
        signal,
      );
      if (!signal.aborted) {
        const synced = recalculateDeliveryQuoteForSubtotal(
          quote,
          branch,
          cartStore.getSummary().subtotal,
        );
        appStore.setDeliveryQuote(synced);
      }
    } catch {
      // Cancelación intencional de solicitud obsoleta.
    }
  };

  deliveryRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      const method = radio.value as DeliveryMethod;
      quoteAbortController?.abort();
      appStore.setDeliveryMethod(method);
      if (method === 'delivery' && addressInput) {
        setFieldError(addressInput, null);
        if (appStore.getState().selectedAddressCoords) {
          void recalculateDeliveryForCurrentAddress();
        }
      }
    });
  });

  if (addressInput && suggestionsBox) {
    addressInput.addEventListener('input', () => {
      clearTimeout(searchDebounceTimer);
      searchAbortController?.abort();
      // La cotización en vuelo es de la dirección anterior.
      quoteAbortController?.abort();

      const rawValue = addressInput.value;
      appStore.setSelectedAddress(rawValue, null);
      setFieldError(addressInput, null);

      if (rawValue.trim().length < 4) {
        suggestionsBox.hidden = true;
        suggestionsBox.innerHTML = '';
        return;
      }

      searchDebounceTimer = setTimeout(async () => {
        searchAbortController = new AbortController();
        const { signal } = searchAbortController;

        try {
          const suggestions = await searchChileAddresses(rawValue, signal);
          if (signal.aborted) return;

          if (suggestions.length === 0) {
            suggestionsBox.hidden = true;
            suggestionsBox.innerHTML = '';
            return;
          }

          suggestionsBox.innerHTML = suggestions
            .map(
              (place, idx) => `
                <li>
                  <button type="button" class="suggestion-item" data-suggestion-idx="${idx}">
                    ${iconMarkup('location')}
                    <span>${escapeHtml(place.displayName)}</span>
                  </button>
                </li>
              `,
            )
            .join('');
          suggestionsBox.hidden = false;

          suggestionsBox
            .querySelectorAll<HTMLButtonElement>('.suggestion-item')
            .forEach((btn) => {
              btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.suggestionIdx);
                const selected = suggestions[idx];
                if (!selected) return;

                addressInput.value = selected.displayName;
                suggestionsBox.hidden = true;
                suggestionsBox.innerHTML = '';
                appStore.setSelectedAddress(selected.displayName, selected.coords);
                void recalculateDeliveryForCurrentAddress();
              });
            });
        } catch {
          if (!signal.aborted) {
            suggestionsBox.hidden = true;
          }
        }
      }, 400);
    });
  }

  paymentSelect?.addEventListener('change', () => {
    appStore.setPaymentMethod(paymentSelect.value as PaymentMethod);
  });

  if (baseSauceSelect) {
    baseSauceSelect.innerHTML = BASE_SAUCE_OPTIONS.map(
      (opt) => `<option value="${escapeHtml(opt.id)}">${escapeHtml(opt.label)}</option>`,
    ).join('');
    baseSauceSelect.value = cartStore.getBaseSauce();
    baseSauceSelect.addEventListener('change', () => {
      cartStore.setBaseSauce(baseSauceSelect.value as BaseSaucePreference);
    });
  }

  extraSaucesListEl?.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-sauce-action]');
    if (!btn) return;
    const sauceId = btn.dataset.sauceId;
    const action = btn.dataset.sauceAction;
    if (!sauceId || !action) return;

    if (action === 'minus') cartStore.updateExtraSauceQuantity(sauceId, -1);
    if (action === 'plus') cartStore.updateExtraSauceQuantity(sauceId, 1);
  });

  copyTransferBtn?.addEventListener('click', async () => {
    const branch = appStore.getSelectedBranch();
    if (!branch.hasVerifiedTransferDetails) {
      showToast(branch.transferValidationWarning ?? UNVERIFIED_TRANSFER_USER_MESSAGE, 'warning');
      return;
    }

    const td = branch.transferDetails;
    const lines = [
      `Datos transferencia ${branch.name}`,
      `Banco: ${td.bank}`,
      `RUT: ${td.rut}`,
      `Nombre: ${td.accountHolder}`,
      `Cuenta: ${td.accountType}${td.accountNumber ? ` · ${td.accountNumber}` : ' (por confirmar en sucursal)'}`,
    ];
    if (td.email) lines.push(`Correo: ${td.email}`);
    const text = lines.join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('Datos de transferencia copiados.', 'success');
    } catch {
      showToast('No se pudo copiar automáticamente.', 'warning');
    }
  });

  const buildCurrentOrderPayload = () => {
    const state = appStore.getState();
    return {
      brandName: BRAND_CONFIG.name,
      branch: appStore.getSelectedBranch(),
      branchSelectionSource: state.branchSelectionSource,
      items: cartStore.getItems(),
      baseSauce: cartStore.getBaseSauce(),
      extraSauces: cartStore.getExtraSauces(),
      deliveryMethod: state.deliveryMethod,
      paymentMethod: state.paymentMethod,
      customerName: customerNameInput?.value ?? '',
      deliveryAddress: addressInput?.value ?? '',
      addressNotes: addressNotesInput?.value ?? '',
      deliveryQuote: state.deliveryQuote,
    };
  };

  const validateAndReport = (): ReturnType<typeof buildCurrentOrderPayload> | null => {
    const payload = buildCurrentOrderPayload();
    const result = validateOrderPayload(payload);

    if (customerNameInput) {
      setFieldError(customerNameInput, result.errors.customerName ?? null);
    }
    if (addressInput) {
      setFieldError(
        addressInput,
        payload.deliveryMethod === 'delivery' ? (result.errors.deliveryAddress ?? null) : null,
      );
    }

    if (!result.valid) {
      const firstError =
        result.errors.placeholderBranch ??
        result.errors.transferPayment ??
        result.errors.cart ??
        result.errors.branch ??
        result.errors.customerName ??
        result.errors.deliveryAddress ??
        result.errors.deliveryCoverage ??
        'Revisa los datos del pedido.';

      showToast(firstError, 'warning');

      if (result.errors.transferPayment) {
        paymentSelect?.focus();
      } else if (result.errors.customerName) {
        customerNameInput?.focus();
      } else if (result.errors.deliveryAddress) {
        addressInput?.focus();
      }
      return null;
    }

    return payload;
  };

  sendWhatsappBtn?.addEventListener('click', () => {
    const payload = validateAndReport();
    if (!payload) return;

    const message = buildWhatsAppOrderMessage(payload);
    const whatsappUrl = buildWhatsAppUrl(payload.branch.whatsappPhone, message);

    showToast(`Abriendo WhatsApp hacia ${payload.branch.shortName}...`, 'success');
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  });

  copyOrderBtn?.addEventListener('click', async () => {
    const payload = validateAndReport();
    if (!payload) return;

    const message = buildWhatsAppOrderMessage(payload);
    try {
      await navigator.clipboard.writeText(message);
      showToast('Resumen de pedido copiado al portapapeles.', 'success');
    } catch {
      showToast('No fue posible copiar el pedido al portapapeles.', 'error');
    }
  });

  let lastBranchId = appStore.getSelectedBranch().id;

  const render = () => {
    const state = appStore.getState();
    const branch = appStore.getSelectedBranch();
    const items = cartStore.getItems();

    // Sincronización idempotente de tarifa/umbral con metros exactos (evita desfase si cambia el subtotal
    // mientras estaba calculando o cerca del borde de un tramo).
    const rawSubtotal = cartStore.getSummary().subtotal;
    if (
      state.deliveryMethod === 'delivery' &&
      (state.deliveryQuote.source === 'osrm' || state.deliveryQuote.source === 'haversine')
    ) {
      const syncedQuote = recalculateDeliveryQuoteForSubtotal(
        state.deliveryQuote,
        branch,
        rawSubtotal,
      );
      if (
        syncedQuote.cost !== state.deliveryQuote.cost ||
        syncedQuote.status !== state.deliveryQuote.status ||
        syncedQuote.isFreeByThreshold !== state.deliveryQuote.isFreeByThreshold ||
        syncedQuote.message !== state.deliveryQuote.message
      ) {
        appStore.setDeliveryQuote(syncedQuote);
        return;
      }
    }

    if (branch.id !== lastBranchId) {
      lastBranchId = branch.id;
      if (state.deliveryMethod === 'delivery' && state.selectedAddressCoords) {
        // Publica 'calculating' y vuelve a renderizar; seguir pintaría el estado anterior.
        void recalculateDeliveryForCurrentAddress();
        return;
      }
    }

    const isPlaceholder = branch.isPlaceholderData;
    const isTransferSelected = state.paymentMethod === 'Transferencia Bancaria';
    const isUnverifiedTransferBlocked = isTransferSelected && !branch.hasVerifiedTransferDetails;
    const isOrderBlocked = isPlaceholder || isUnverifiedTransferBlocked;

    const blockMessage = isPlaceholder
      ? `${branch.shortName}: ${PLACEHOLDER_BRANCH_WARNING}`
      : isUnverifiedTransferBlocked
        ? (branch.transferValidationWarning ?? UNVERIFIED_TRANSFER_USER_MESSAGE)
        : '';

    if (placeholderWarningEl) {
      placeholderWarningEl.hidden = !blockMessage;
      placeholderWarningEl.textContent = blockMessage;
    }
    if (sendWhatsappBtn) {
      sendWhatsappBtn.disabled = isOrderBlocked;
      sendWhatsappBtn.setAttribute('aria-disabled', String(isOrderBlocked));
    }
    if (copyOrderBtn) {
      copyOrderBtn.disabled = isOrderBlocked;
      copyOrderBtn.setAttribute('aria-disabled', String(isOrderBlocked));
    }

    if (paymentSelect && paymentSelect.value !== state.paymentMethod) {
      paymentSelect.value = state.paymentMethod;
    }

    const summary = cartStore.getSummary(
      state.deliveryMethod === 'delivery' ? state.deliveryQuote : createIdleDeliveryQuote(),
    );

    countBadges.forEach((badge) => {
      badge.textContent = String(summary.totalQty);
    });

    if (cartBranchSelect && cartBranchSelect.value !== branch.id) {
      cartBranchSelect.value = branch.id;
    }

    if (branchDestinationEl) {
      const placeholderNote = branch.isPlaceholderData
        ? '<span class="branch-pill branch-pill-warn">Datos por confirmar</span>'
        : '';
      branchDestinationEl.innerHTML = `
        <strong>${escapeHtml(branch.name)}</strong>
        <span>${escapeHtml(branch.address)}</span>
        <span>El pedido se envía al WhatsApp +${escapeHtml(branch.whatsappPhone)}</span>
        <span>${BRANCH_SOURCE_HINTS[state.branchSelectionSource]}</span>
        ${placeholderNote}
      `;
    }

    if (pickupBranchAddressEl) {
      pickupBranchAddressEl.textContent = `${branch.name} — ${branch.address}`;
    }

    deliveryRadios.forEach((radio) => {
      const checked = radio.value === state.deliveryMethod;
      radio.checked = checked;
      radio.closest('label')?.classList.toggle('active', checked);
    });

    const isDelivery = state.deliveryMethod === 'delivery';
    if (addressContainer) addressContainer.hidden = !isDelivery;
    if (addressNotesGroup) addressNotesGroup.hidden = !isDelivery;
    if (addressInput) addressInput.required = isDelivery;

    if (costIndicator) {
      if (!isDelivery) {
        costIndicator.hidden = true;
      } else if (state.deliveryQuote.status === 'idle' && !state.selectedAddress) {
        costIndicator.hidden = true;
      } else {
        costIndicator.hidden = false;
        costIndicator.dataset.status = state.deliveryQuote.status;
        costIndicator.textContent = state.deliveryQuote.message;
      }
    }

    if (transferBox && transferDetailsEl) {
      transferBox.hidden = !isTransferSelected;
      transferBox.classList.toggle('transfer-box--warning', isUnverifiedTransferBlocked);
      if (copyTransferBtn) {
        copyTransferBtn.hidden = isUnverifiedTransferBlocked;
      }
      if (transferNoteEl) {
        transferNoteEl.hidden = isUnverifiedTransferBlocked;
      }

      if (isUnverifiedTransferBlocked) {
        const warningText = branch.transferValidationWarning ?? UNVERIFIED_TRANSFER_USER_MESSAGE;
        transferDetailsEl.innerHTML = `
          <p class="transfer-warning-text">${escapeHtml(warningText)}</p>
          <a
            href="https://api.whatsapp.com/send?phone=${encodeURIComponent(branch.whatsappPhone)}"
            target="_blank"
            rel="noopener noreferrer"
            class="transfer-direct-wa-link"
          >
            Confirmar datos por WhatsApp directo con ${escapeHtml(branch.shortName)} (+${escapeHtml(branch.whatsappPhone)})
          </a>
        `;
      } else {
        const td = branch.transferDetails;
        transferDetailsEl.innerHTML = `
          <p class="transfer-detail"><strong>Sucursal:</strong> ${escapeHtml(branch.shortName)}</p>
          <p class="transfer-detail"><strong>Banco:</strong> ${escapeHtml(td.bank)}</p>
          <p class="transfer-detail"><strong>RUT:</strong> ${escapeHtml(td.rut)}</p>
          <p class="transfer-detail"><strong>Nombre:</strong> ${escapeHtml(td.accountHolder)}</p>
          <p class="transfer-detail"><strong>Cuenta:</strong> ${escapeHtml(td.accountType)}${td.accountNumber ? ` · ${escapeHtml(td.accountNumber)}` : ' (confirmar número por WhatsApp)'}</p>
          ${td.email ? `<p class="transfer-detail"><strong>Correo:</strong> ${escapeHtml(td.email)}</p>` : ''}
        `;
      }
    }

    if (saucesBadgeEl) {
      saucesBadgeEl.textContent =
        summary.saucesQty > 0 ? `+${summary.saucesQty} extra` : 'Cortesía incluida';
      saucesBadgeEl.classList.toggle('has-extras', summary.saucesQty > 0);
    }
    if (baseSauceSelect && baseSauceSelect.value !== cartStore.getBaseSauce()) {
      baseSauceSelect.value = cartStore.getBaseSauce();
    }
    if (extraSaucesTotalEl) {
      extraSaucesTotalEl.textContent =
        summary.saucesSubtotal > 0 ? `+${formatCLP(summary.saucesSubtotal)}` : '$0';
    }
    if (saucesSummaryRowEl) {
      saucesSummaryRowEl.hidden = summary.saucesSubtotal === 0;
    }
    if (saucesSubtotalEl) {
      saucesSubtotalEl.textContent = formatCLP(summary.saucesSubtotal);
    }
    if (extraSaucesListEl) {
      extraSaucesListEl.innerHTML = OFFICIAL_EXTRA_SAUCES.map((sauce) => {
        const qty = cartStore.getExtraSauceQty(sauce.id);
        return `
          <div class="sauce-row">
            <div class="sauce-info">
              <span class="sauce-name">${escapeHtml(sauce.name)}</span>
              <span class="sauce-price">${formatCLP(sauce.price)}</span>
            </div>
            <div class="sauce-controls">
              <button
                type="button"
                class="sauce-qty-btn"
                data-sauce-action="minus"
                data-sauce-id="${escapeHtml(sauce.id)}"
                aria-label="Quitar ${escapeHtml(sauce.name)}"
                ${qty === 0 ? 'disabled' : ''}
              >−</button>
              <span class="sauce-qty-val" aria-live="polite">${qty}</span>
              <button
                type="button"
                class="sauce-qty-btn"
                data-sauce-action="plus"
                data-sauce-id="${escapeHtml(sauce.id)}"
                aria-label="Agregar ${escapeHtml(sauce.name)}"
              >+</button>
            </div>
          </div>
        `;
      }).join('');
    }

    if (subtotalEl) subtotalEl.textContent = formatCLP(summary.subtotal);
    if (deliveryEl) {
      if (summary.subtotal === 0) {
        deliveryEl.textContent = formatCLP(0);
      } else if (!isDelivery) {
        deliveryEl.textContent = '$0 (Retiro)';
      } else if (state.deliveryQuote.status === 'idle') {
        deliveryEl.textContent = 'Por calcular';
      } else if (state.deliveryQuote.status === 'calculating') {
        deliveryEl.textContent = 'Calculando…';
      } else if (state.deliveryQuote.status === 'out_of_range') {
        deliveryEl.textContent = 'Fuera de cobertura';
      } else if (summary.deliveryCost === 0) {
        deliveryEl.textContent = '$0 (¡GRATIS!)';
      } else {
        deliveryEl.textContent = formatCLP(summary.deliveryCost);
      }
    }
    if (totalEl) totalEl.textContent = formatCLP(summary.total);

    if (!itemsContainer) return;

    if (items.length === 0) {
      itemsContainer.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon">${iconMarkup('chopsticks')}</div>
          <p class="cart-empty-title">Tu pedido está vacío aún</p>
          <p class="cart-empty-sub">Agrega promos, rolls, sushiburgers o gohan para comenzar.</p>
        </div>
      `;
      return;
    }

    itemsContainer.innerHTML = items
      .map(
        (item) => `
          <div class="cart-item">
            <div class="item-info">
              <h5>${escapeHtml(item.title)}</h5>
              <span class="item-price">${formatCLP(item.price)} c/u</span>
            </div>
            <div class="item-controls">
              <button type="button" class="qty-btn" data-action="minus" data-id="${escapeHtml(item.id)}" aria-label="Disminuir cantidad de ${escapeHtml(item.title)}">−</button>
              <span class="item-qty" aria-live="polite">${item.qty}</span>
              <button type="button" class="qty-btn" data-action="plus" data-id="${escapeHtml(item.id)}" aria-label="Aumentar cantidad de ${escapeHtml(item.title)}">+</button>
              <button type="button" class="btn-remove" data-action="remove" data-id="${escapeHtml(item.id)}" aria-label="Eliminar ${escapeHtml(item.title)}">&times;</button>
            </div>
          </div>
        `,
      )
      .join('');

    itemsContainer.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const action = btn.dataset.action;
        if (!id || !action) return;

        if (action === 'minus') cartStore.updateQuantity(id, -1);
        if (action === 'plus') cartStore.updateQuantity(id, 1);
        if (action === 'remove') cartStore.removeItem(id);
      });
    });
  };

  appStore.subscribe(render);
  cartStore.subscribe(render);
}
