import {
  getActiveBranches,
  getBranchGroupLabel,
  groupBranchesForSelect,
  renderGroupedBranchOptionsHtml,
} from '../config/branches.ts';
import { getBranchOpenStatus } from '../services/branch-locator.ts';
import {
  queryGeolocationPermission,
  requestBrowserPosition,
} from '../services/geolocation.ts';
import type { AppStore } from '../state/app-store.ts';
import { createBranchDetector, type DetectionTrigger } from '../state/branch-detection.ts';
import { formatCLP } from '../utils/format.ts';
import { escapeHtml } from '../utils/sanitize.ts';
import { iconMarkup } from './icons.ts';
import { hideToast, showToast } from './Toast.ts';

const DETECT_BUSY_LABEL = 'Buscando ubicación…';

/**
 * Componente de selección de sucursal con geolocalización automática + respaldo manual.
 */
export function mountBranchSelector(appStore: AppStore): void {
  const branchSelect = document.getElementById('branch-select') as HTMLSelectElement | null;
  const detectBtns = document.querySelectorAll<HTMLButtonElement>('.detect-branch-trigger');
  const geoFeedbackEls = document.querySelectorAll<HTMLElement>('.branch-geo-feedback');
  const cartDialog = document.getElementById('cart-overlay') as HTMLDialogElement | null;
  const activeSummaryEl = document.getElementById('active-branch-summary');
  const navBranchChipEl = document.getElementById('nav-branch-name');
  const liveStatusEl = document.getElementById('live-status-container');
  const branchesGridEl = document.getElementById('branches-grid');
  const branchesGroupFilterEl = document.getElementById(
    'branches-group-filter',
  ) as HTMLSelectElement | null;
  const branchesCountLabelEl = document.getElementById('branches-count-label');
  const footerBranchInfoEl = document.getElementById('footer-branch-info');
  const footerBranchHoursEl = document.getElementById('footer-branch-hours');

  const branches = getActiveBranches();
  const branchGroups = groupBranchesForSelect(branches);
  let selectedGroupFilter: string = getBranchGroupLabel(appStore.getSelectedBranch());
  let userPinnedGroupFilter = false;
  // Cada botón conserva su texto propio para restaurarlo al terminar la búsqueda.
  const idleLabels = new Map(
    [...detectBtns].map((btn) => [
      btn,
      btn.querySelector('.detect-branch-label')?.textContent ?? '',
    ]),
  );

  if (branchSelect) {
    branchSelect.innerHTML = renderGroupedBranchOptionsHtml(branches);

    branchSelect.addEventListener('change', () => {
      const selected = appStore.selectBranch(branchSelect.value, 'manual');
      showToast(`Sucursal seleccionada: ${selected.shortName}`, 'success');
    });
  }

  if (branchesGroupFilterEl) {
    branchesGroupFilterEl.innerHTML = [
      ...branchGroups.map(
        (group) =>
          `<option value="${escapeHtml(group.label)}">${escapeHtml(group.label)} (${group.branches.length})</option>`,
      ),
      `<option value="__all__">Todas las sucursales (${branches.length})</option>`,
    ].join('');

    branchesGroupFilterEl.value = selectedGroupFilter;
    branchesGroupFilterEl.addEventListener('change', () => {
      selectedGroupFilter = branchesGroupFilterEl.value;
      userPinnedGroupFilter = true;
      render();
    });
  }

  const detector = createBranchDetector(appStore, {
    requestPosition: () => requestBrowserPosition(),
    branches,
    isSelectionLocked: () => cartDialog?.open ?? false,
  });

  const runDetection = async (trigger: DetectionTrigger, fallbackSelectId?: string) => {
    const previousId = appStore.getSelectedBranch().id;
    if (trigger === 'user') {
      hideToast();
    }

    const outcome = await detector.detect(trigger);
    if (outcome.kind === 'busy') return;

    const current = appStore.getSelectedBranch();
    if (trigger === 'auto') {
      // Sin acción del cliente solo se interrumpe si el local de destino cambió.
      if (current.id !== previousId) {
        showToast(`Sucursal cercana: ${current.shortName}`, 'info');
      }
      return;
    }

    if (outcome.kind === 'selected') {
      showToast(`Sucursal detectada: ${current.shortName}`, 'success');
    } else if (outcome.kind === 'kept') {
      showToast(`Sucursal activa: ${current.shortName}`, 'info');
    } else {
      showToast('No pudimos detectar tu ubicación. Elige tu sucursal manualmente.', 'warning');
      if (fallbackSelectId) {
        // Respaldo inmediato: llevar foco al selector manual junto al botón usado.
        document.getElementById(fallbackSelectId)?.focus();
      }
    }
  };

  detectBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      void runDetection('user', btn.dataset.focusTarget);
    });
  });

  const render = () => {
    const state = appStore.getState();
    const activeBranch = appStore.getSelectedBranch();
    const status = getBranchOpenStatus(activeBranch);
    const distanceMatch = state.branchDistances.find(
      (entry) => entry.branch.id === activeBranch.id,
    );

    if (branchSelect && branchSelect.value !== activeBranch.id) {
      branchSelect.value = activeBranch.id;
    }

    if (navBranchChipEl) {
      navBranchChipEl.textContent = activeBranch.shortName;
    }

    if (liveStatusEl) {
      liveStatusEl.innerHTML = `
        <div class="store-status-badge ${status.isOpen ? '' : 'closed'}">
          <span class="status-dot" aria-hidden="true"></span>
          <span>${escapeHtml(status.label)} · ${status.isOpen ? escapeHtml(status.nextOpenText) : `Abrimos ${escapeHtml(status.nextOpenText)}`}</span>
        </div>
      `;
    }

    if (activeSummaryEl) {
      const distBadge = distanceMatch
        ? `<span class="branch-pill">${distanceMatch.distanceKm} km aprox.</span>`
        : '';
      const placeholderBadge = activeBranch.isPlaceholderData
        ? `<span class="branch-pill branch-pill-warn">Datos por confirmar</span>`
        : '';

      activeSummaryEl.innerHTML = `
        <div class="branch-active-line">
          <strong>${escapeHtml(activeBranch.name)}</strong>
          ${distBadge}
          ${placeholderBadge}
        </div>
        <p class="branch-active-meta">
          ${iconMarkup('location')} ${escapeHtml(activeBranch.address)} ·
          ${iconMarkup('delivery')} Envío gratis desde ${formatCLP(activeBranch.freeShippingThreshold)} (hasta ${activeBranch.maxDistanceKm} km)
        </p>
      `;
    }

    const isLocating = state.geolocationState === 'locating';
    detectBtns.forEach((btn) => {
      btn.disabled = isLocating;
      btn.setAttribute('aria-busy', String(isLocating));
      const label = btn.querySelector('.detect-branch-label');
      if (label) {
        label.textContent = isLocating ? DETECT_BUSY_LABEL : (idleLabels.get(btn) ?? '');
      }
    });

    geoFeedbackEls.forEach((el) => {
      el.hidden = !state.geolocationMessage;
      el.dataset.state = state.geolocationState;
      el.textContent = state.geolocationMessage;
    });

    if (!userPinnedGroupFilter) {
      selectedGroupFilter = getBranchGroupLabel(activeBranch);
    }
    if (branchesGroupFilterEl && branchesGroupFilterEl.value !== selectedGroupFilter) {
      branchesGroupFilterEl.value = selectedGroupFilter;
    }

    if (branchesGridEl) {
      const visibleBranches =
        selectedGroupFilter === '__all__'
          ? branchGroups.flatMap((group) => group.branches)
          : (branchGroups.find((group) => group.label === selectedGroupFilter)?.branches ??
            branches);

      if (branchesCountLabelEl) {
        branchesCountLabelEl.textContent =
          selectedGroupFilter === '__all__'
            ? `Mostrando las ${visibleBranches.length} sucursales de KamiSushi en Chile`
            : `Mostrando ${visibleBranches.length} ${visibleBranches.length === 1 ? 'sucursal' : 'sucursales'} en ${selectedGroupFilter} (de ${branches.length} totales)`;
      }

      branchesGridEl.innerHTML = visibleBranches
        .map((branch) => {
          const isSelected = branch.id === activeBranch.id;
          const bStatus = getBranchOpenStatus(branch);
          const distEntry = state.branchDistances.find((d) => d.branch.id === branch.id);

          return `
            <article class="branch-card glass-panel ${isSelected ? 'is-selected' : ''}">
              <div class="branch-card-header">
                <div>
                  <span class="branch-commune">${escapeHtml(branch.commune)} · ${escapeHtml(branch.zone)}</span>
                  <h3 class="branch-card-title">${escapeHtml(branch.name)}</h3>
                </div>
                <span class="branch-status-pill ${bStatus.isOpen ? 'open' : 'closed'}">
                  ${bStatus.isOpen ? 'Abierto' : 'Cerrado'}
                </span>
              </div>

              <ul class="branch-card-details">
                <li>${iconMarkup('location')} <span>${escapeHtml(branch.address)}</span></li>
                <li>${iconMarkup('phone')} <span>WhatsApp pedidos: +${escapeHtml(branch.whatsappPhone)}${branch.secondaryPhone ? ` · Alt: +${escapeHtml(branch.secondaryPhone)}` : ''}</span></li>
                <li>${iconMarkup('clock')} <span>${branch.scheduleSummary.map((s) => `${escapeHtml(s.label)}: ${escapeHtml(s.hours)}`).join(' · ')}</span></li>
                <li>${iconMarkup('delivery')} <span>Cobertura hasta ${branch.maxDistanceKm} km · Retiro en local $0</span></li>
                ${distEntry ? `<li>${iconMarkup('compass')} <span>A ~${distEntry.distanceKm} km de tu ubicación</span></li>` : ''}
              </ul>

              ${
                branch.isPlaceholderData
                  ? `<p class="branch-placeholder-note">${iconMarkup('info')} Datos de ejemplo configurables en <code>src/config/branches.ts</code>.</p>`
                  : ''
              }

              <div class="branch-card-actions">
                <button
                  type="button"
                  class="btn ${isSelected ? 'glass-btn-primary' : 'glass-btn-secondary'} btn-select-branch"
                  data-branch-id="${escapeHtml(branch.id)}"
                  ${isSelected ? 'aria-pressed="true"' : 'aria-pressed="false"'}
                >
                  ${isSelected ? `${iconMarkup('check')} Sucursal activa` : 'Elegir esta sucursal'}
                </button>
                <a
                  href="${escapeHtml(branch.googleMapsUrl)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="btn glass-btn"
                >
                  Ver mapa
                </a>
              </div>
            </article>
          `;
        })
        .join('');

      branchesGridEl.querySelectorAll<HTMLButtonElement>('.btn-select-branch').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.branchId;
          if (!id) return;
          const chosen = appStore.selectBranch(id, 'manual');
          showToast(`Sucursal cambiada a ${chosen.shortName}`, 'success');
        });
      });
    }

    if (footerBranchInfoEl) {
      footerBranchInfoEl.innerHTML = `
        <li>${iconMarkup('location')} <strong>Sucursal activa:</strong> ${escapeHtml(activeBranch.name)}</li>
        <li>${iconMarkup('house')} <strong>Dirección:</strong> ${escapeHtml(activeBranch.address)} (${escapeHtml(activeBranch.commune)})</li>
        <li>${iconMarkup('phone')} <strong>WhatsApp pedidos:</strong> +${escapeHtml(activeBranch.whatsappPhone)}</li>
        ${
          activeBranch.secondaryPhone
            ? `<li>${iconMarkup('phone')} <strong>Teléfono alternativo:</strong> +${escapeHtml(activeBranch.secondaryPhone)}</li>`
            : ''
        }
      `;
    }

    if (footerBranchHoursEl) {
      footerBranchHoursEl.innerHTML = activeBranch.scheduleSummary
        .map(
          (entry) =>
            `<li><strong>${escapeHtml(entry.label)}:</strong> ${escapeHtml(entry.hours)}</li>`,
        )
        .join('');
    }
  };

  appStore.subscribe(render);

  // Actualizar estado abierto/cerrado cada minuto.
  setInterval(render, 60000);

  // Detección silenciosa solo con permiso ya concedido: nunca dispara el aviso al cargar.
  void queryGeolocationPermission().then((permission) => {
    if (permission === 'granted') void runDetection('auto');
  });
}
