import { BUILDER_CONFIG } from '../config/menu.ts';
import type { CartStore } from '../state/cart-store.ts';
import type { BuilderProductType, RollBuilderState } from '../types/domain.ts';
import { formatCLP } from '../utils/format.ts';
import { escapeHtml } from '../utils/sanitize.ts';
import { closeModalDialog, openModalDialog, wireDialogLightDismiss } from './DialogHelpers.ts';
import { showToast } from './Toast.ts';

function createInitialBuilderState(): RollBuilderState {
  const defaultProduct = BUILDER_CONFIG.productTypes[0]!;
  const defaultWrap = BUILDER_CONFIG.wraps[0]!;
  const defaultProtein = BUILDER_CONFIG.proteins[0]!;
  const defaultSauce = BUILDER_CONFIG.sauces[0]!;

  return {
    type: defaultProduct.type,
    typeName: defaultProduct.name,
    basePrice: defaultProduct.basePrice,
    wrap: defaultWrap.value,
    wrapExtraCost: defaultWrap.extraCost ?? 0,
    protein: defaultProtein.value,
    proteinExtraCost: defaultProtein.extraCost ?? 0,
    extras: ['Queso Crema', 'Palta'],
    sauce: defaultSauce.value,
  };
}

export function mountRollBuilderModal(cartStore: CartStore): void {
  const dialog = document.getElementById('builder-modal-overlay') as HTMLDialogElement | null;
  const openBtns = document.querySelectorAll<HTMLElement>('.open-builder-trigger');
  const closeBtn = document.getElementById('close-builder-modal-btn');

  const typeGrid = document.getElementById('builder-type-grid');
  const wrapGrid = document.getElementById('builder-wrap-grid');
  const proteinGrid = document.getElementById('builder-protein-grid');
  const extrasGrid = document.getElementById('builder-extras-grid');
  const sauceGrid = document.getElementById('builder-sauce-grid');

  const btnPrev = document.getElementById('btn-wizard-prev') as HTMLButtonElement | null;
  const btnNext = document.getElementById('btn-wizard-next') as HTMLButtonElement | null;
  const btnAddCustom = document.getElementById('btn-add-custom-roll') as HTMLButtonElement | null;
  const progressBar = document.getElementById('wizard-progress-bar');
  const progressFill = document.getElementById('wizard-progress-fill');
  const totalPriceEl = document.getElementById('builder-total-price');
  const extrasHintEl = document.getElementById('builder-extras-hint');

  if (!dialog || !typeGrid || !wrapGrid || !proteinGrid || !extrasGrid || !sauceGrid) return;

  let state: RollBuilderState = createInitialBuilderState();
  let currentStep = 1;
  const maxSteps = 5;

  const getMaxExtras = (type: BuilderProductType): number =>
    BUILDER_CONFIG.productTypes.find((p) => p.type === type)?.maxExtras ?? 2;

  const calculatePrice = (): number => {
    const wrapCost = state.type === 'roll' ? state.wrapExtraCost : 0;
    return state.basePrice + wrapCost + state.proteinExtraCost;
  };

  const renderOptions = () => {
    typeGrid.innerHTML = BUILDER_CONFIG.productTypes
      .map(
        (opt) => `
          <button
            type="button"
            class="option-btn ${state.type === opt.type ? 'selected' : ''}"
            data-type="${escapeHtml(opt.type)}"
            aria-pressed="${state.type === opt.type ? 'true' : 'false'}"
          >
            <span>${escapeHtml(opt.label)}</span>
            <span class="option-price">${formatCLP(opt.basePrice)}</span>
          </button>
        `,
      )
      .join('');

    wrapGrid.innerHTML = BUILDER_CONFIG.wraps
      .map(
        (opt) => `
          <button
            type="button"
            class="option-btn ${state.wrap === opt.value ? 'selected' : ''}"
            data-wrap="${escapeHtml(opt.value)}"
            aria-pressed="${state.wrap === opt.value ? 'true' : 'false'}"
          >
            ${escapeHtml(opt.label)}
          </button>
        `,
      )
      .join('');

    proteinGrid.innerHTML = BUILDER_CONFIG.proteins
      .map(
        (opt) => `
          <button
            type="button"
            class="option-btn ${state.protein === opt.value ? 'selected' : ''}"
            data-protein="${escapeHtml(opt.value)}"
            aria-pressed="${state.protein === opt.value ? 'true' : 'false'}"
          >
            ${escapeHtml(opt.label)}
          </button>
        `,
      )
      .join('');

    extrasGrid.innerHTML = BUILDER_CONFIG.extras
      .map((opt) => {
        const selected = state.extras.includes(opt.value);
        return `
          <button
            type="button"
            class="option-btn ${selected ? 'selected' : ''}"
            data-extra-item="${escapeHtml(opt.value)}"
            aria-pressed="${selected ? 'true' : 'false'}"
          >
            ${escapeHtml(opt.label)}
          </button>
        `;
      })
      .join('');

    sauceGrid.innerHTML = BUILDER_CONFIG.sauces
      .map(
        (opt) => `
          <button
            type="button"
            class="option-btn ${state.sauce === opt.value ? 'selected' : ''}"
            data-sauce="${escapeHtml(opt.value)}"
            aria-pressed="${state.sauce === opt.value ? 'true' : 'false'}"
          >
            ${escapeHtml(opt.label)}
          </button>
        `,
      )
      .join('');
  };

  const updateUI = () => {
    dialog.querySelectorAll<HTMLElement>('.wizard-step').forEach((stepEl) => {
      const stepNum = Number(stepEl.dataset.step ?? '1');
      const isCurrent = stepNum === currentStep;
      stepEl.classList.toggle('active-step', isCurrent);
      stepEl.hidden = !isCurrent;
    });

    const pct = Math.round((currentStep / maxSteps) * 100);
    if (progressFill) progressFill.style.width = `${pct}%`;
    progressBar?.setAttribute('aria-valuenow', String(currentStep));

    if (btnPrev) btnPrev.hidden = currentStep <= 1;
    if (btnNext) btnNext.hidden = currentStep >= maxSteps;
    if (btnAddCustom) btnAddCustom.hidden = currentStep < maxSteps;

    if (totalPriceEl) totalPriceEl.textContent = formatCLP(calculatePrice());
    if (extrasHintEl) {
      const maxExtras = getMaxExtras(state.type);
      extrasHintEl.textContent = `Seleccionados: ${state.extras.length}/${maxExtras} máximo`;
    }
  };

  const resetWizard = () => {
    state = createInitialBuilderState();
    currentStep = 1;
    renderOptions();
    updateUI();
  };

  wireDialogLightDismiss(dialog, resetWizard);

  openBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      resetWizard();
      openModalDialog(dialog);
    });
  });

  closeBtn?.addEventListener('click', () => closeModalDialog(dialog));

  typeGrid.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-type]');
    if (!btn) return;
    const chosen = BUILDER_CONFIG.productTypes.find((p) => p.type === btn.dataset.type);
    if (!chosen) return;

    state.type = chosen.type;
    state.typeName = chosen.name;
    state.basePrice = chosen.basePrice;
    const maxAllowed = chosen.maxExtras;
    if (state.extras.length > maxAllowed) {
      state.extras = state.extras.slice(0, maxAllowed);
    }
    renderOptions();
    updateUI();
  });

  wrapGrid.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-wrap]');
    if (!btn) return;
    const chosen = BUILDER_CONFIG.wraps.find((w) => w.value === btn.dataset.wrap);
    if (!chosen) return;

    state.wrap = chosen.value;
    state.wrapExtraCost = chosen.extraCost ?? 0;
    renderOptions();
    updateUI();
  });

  proteinGrid.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-protein]');
    if (!btn) return;
    const chosen = BUILDER_CONFIG.proteins.find((p) => p.value === btn.dataset.protein);
    if (!chosen) return;

    state.protein = chosen.value;
    state.proteinExtraCost = chosen.extraCost ?? 0;
    renderOptions();
    updateUI();
  });

  extrasGrid.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-extra-item]');
    if (!btn) return;
    const extraVal = btn.dataset.extraItem;
    if (!extraVal) return;

    if (state.extras.includes(extraVal)) {
      state.extras = state.extras.filter((item) => item !== extraVal);
    } else {
      const limit = getMaxExtras(state.type);
      if (state.extras.length >= limit) {
        showToast(`Para ${state.typeName} puedes elegir máximo ${limit} agregados.`, 'warning');
        return;
      }
      state.extras = [...state.extras, extraVal];
    }
    renderOptions();
    updateUI();
  });

  sauceGrid.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-sauce]');
    if (!btn) return;
    const chosen = BUILDER_CONFIG.sauces.find((s) => s.value === btn.dataset.sauce);
    if (!chosen) return;

    state.sauce = chosen.value;
    renderOptions();
    updateUI();
  });

  btnNext?.addEventListener('click', () => {
    if (currentStep === 1 && state.type !== 'roll') {
      currentStep = 3;
    } else {
      currentStep = Math.min(maxSteps, currentStep + 1);
    }
    updateUI();
  });

  btnPrev?.addEventListener('click', () => {
    if (currentStep === 3 && state.type !== 'roll') {
      currentStep = 1;
    } else {
      currentStep = Math.max(1, currentStep - 1);
    }
    updateUI();
  });

  btnAddCustom?.addEventListener('click', () => {
    if (state.extras.length === 0) {
      showToast('Elige al menos 1 agregado (ej. Queso Crema o Palta).', 'warning');
      currentStep = 4;
      updateUI();
      return;
    }

    const wrapSection = state.type === 'roll' ? `Env: ${state.wrap} | ` : '';
    const customTitle = `[PERSONALIZADO] ${state.typeName} (${wrapSection}Prot: ${state.protein} | Extras: ${state.extras.join(', ')} | Salsa: ${state.sauce})`;

    cartStore.addCustomItem(customTitle, calculatePrice());
    showToast('Pedido personalizado agregado al carrito.', 'success');
    closeModalDialog(dialog);
  });

  resetWizard();
}
