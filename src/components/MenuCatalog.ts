import { MENU_CATEGORIES, MENU_ITEMS } from '../config/menu.ts';
import type { AppStore } from '../state/app-store.ts';
import type { CartStore } from '../state/cart-store.ts';
import type { MenuCategoryId, MenuItem } from '../types/domain.ts';
import { formatCLP, normalizeSearchText } from '../utils/format.ts';
import { escapeHtml } from '../utils/sanitize.ts';
import { iconMarkup } from './icons.ts';
import { showToast } from './Toast.ts';

export function mountMenuCatalog(
  appStore: AppStore,
  cartStore: CartStore,
  onInspectProduct: (item: MenuItem) => void,
): void {
  const tabsContainer = document.getElementById('filter-tabs');
  const searchInput = document.getElementById('menu-search') as HTMLInputElement | null;
  const clearSearchBtn = document.getElementById('clear-search-btn') as HTMLButtonElement | null;
  const gridEl = document.getElementById('menu-grid');

  if (!tabsContainer || !gridEl) return;

  tabsContainer.innerHTML = MENU_CATEGORIES.map(
    (cat) => `
      <button
        type="button"
        class="filter-tab"
        data-category="${cat.id}"
        aria-pressed="${cat.id === appStore.getState().currentCategory ? 'true' : 'false'}"
      >
        ${iconMarkup(cat.icon)}
        <span>${escapeHtml(cat.label)}</span>
      </button>
    `,
  ).join('');

  tabsContainer.querySelectorAll<HTMLButtonElement>('.filter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const category = (tab.dataset.category as MenuCategoryId) ?? 'all';
      if (navigator.vibrate) navigator.vibrate(25);
      appStore.setCategory(category);
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      appStore.setSearchQuery(searchInput.value);
    });
  }

  if (clearSearchBtn && searchInput) {
    clearSearchBtn.addEventListener('click', () => {
      searchInput.value = '';
      appStore.setSearchQuery('');
      searchInput.focus();
    });
  }

  const render = () => {
    const { currentCategory, searchQuery } = appStore.getState();
    const normalizedQuery = normalizeSearchText(searchQuery);

    if (clearSearchBtn) {
      clearSearchBtn.hidden = searchQuery.trim().length === 0;
    }

    tabsContainer.querySelectorAll<HTMLButtonElement>('.filter-tab').forEach((tab) => {
      const isActive = tab.dataset.category === currentCategory;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    const filtered = MENU_ITEMS.filter((item) => {
      const matchCat = currentCategory === 'all' || item.category === currentCategory;
      if (!matchCat) return false;
      if (!normalizedQuery) return true;
      const haystack = normalizeSearchText(`${item.title} ${item.desc} ${item.category}`);
      return haystack.includes(normalizedQuery);
    });

    if (filtered.length === 0) {
      gridEl.innerHTML = `
        <div class="menu-empty-state">
          <div class="menu-empty-icon">${iconMarkup('search')}</div>
          <h3>No encontramos productos con esa búsqueda</h3>
          <p>Prueba con "salmón", "camarón", "gohan", "handroll" o limpia el filtro.</p>
          <button type="button" class="btn glass-btn-secondary" id="reset-filters-btn">Ver toda la carta</button>
        </div>
      `;
      document.getElementById('reset-filters-btn')?.addEventListener('click', () => {
        if (searchInput) searchInput.value = '';
        appStore.setSearchQuery('');
        appStore.setCategory('all');
      });
      return;
    }

    gridEl.innerHTML = filtered
      .map((item) => {
        const badgeHtml = item.badge
          ? `<span class="card-badge ${escapeHtml(item.badgeType ?? '')}">${escapeHtml(item.badge)}</span>`
          : '';
        return `
          <article class="menu-card glass-panel" data-item-id="${escapeHtml(item.id)}">
            ${badgeHtml}
            <button type="button" class="card-preview-trigger" aria-label="Ver detalles de ${escapeHtml(item.title)}">
              <div class="card-img-wrapper">
                <img src="${escapeHtml(item.img)}" alt="${escapeHtml(item.title)}" class="card-img" loading="lazy" decoding="async" />
              </div>
              <div class="card-body">
                <h3 class="card-title">${escapeHtml(item.title)}</h3>
                <p class="card-desc">${escapeHtml(item.desc)}</p>
              </div>
            </button>
            <div class="card-footer">
              <span class="card-price">${formatCLP(item.price)}</span>
              <button
                type="button"
                class="btn-add glass-btn-primary"
                data-add-id="${escapeHtml(item.id)}"
                aria-label="Agregar ${escapeHtml(item.title)} al pedido"
              >
                ${iconMarkup('plus')}
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    gridEl.querySelectorAll<HTMLButtonElement>('.card-preview-trigger').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const card = trigger.closest<HTMLElement>('.menu-card');
        const id = card?.dataset.itemId;
        const found = MENU_ITEMS.find((i) => i.id === id);
        if (found) onInspectProduct(found);
      });
    });

    gridEl.querySelectorAll<HTMLButtonElement>('.btn-add').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.addId;
        const found = MENU_ITEMS.find((i) => i.id === id);
        if (!found) return;
        cartStore.addItem(found);
        btn.classList.add('is-added');
        setTimeout(() => btn.classList.remove('is-added'), 650);
        if (navigator.vibrate) navigator.vibrate(25);
        showToast(`Agregado: ${found.title}`, 'success');
      });
    });
  };

  appStore.subscribe(render);
}
