import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';

import { mountBranchSelector } from './components/BranchSelector.ts';
import { mountCartDrawer } from './components/CartDrawer.ts';
import { hydratePictograms } from './components/icons.ts';
import { mountMenuCatalog } from './components/MenuCatalog.ts';
import { mountProductModal } from './components/ProductModal.ts';
import { mountPwaSupport } from './components/PwaInstallBanner.ts';
import { mountRollBuilderModal } from './components/RollBuilderModal.ts';
import { BRAND_CONFIG } from './config/brand.ts';
import { AppStore } from './state/app-store.ts';
import { CartStore } from './state/cart-store.ts';

function setupNavigation(appStore: AppStore): void {
  const hamburgerBtn = document.getElementById('hamburger-btn') as HTMLButtonElement | null;
  const navLinks = document.getElementById('primary-nav-links');

  const closeMobileMenu = () => {
    hamburgerBtn?.classList.remove('open');
    hamburgerBtn?.setAttribute('aria-expanded', 'false');
    navLinks?.classList.remove('open');
  };

  if (hamburgerBtn && navLinks) {
    hamburgerBtn.addEventListener('click', () => {
      const nextOpen = !navLinks.classList.contains('open');
      hamburgerBtn.classList.toggle('open', nextOpen);
      hamburgerBtn.setAttribute('aria-expanded', String(nextOpen));
      navLinks.classList.toggle('open', nextOpen);
    });

    navLinks.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMobileMenu);
    });
  }

  // Botón inferior "Promos" activa directamente la categoría promos
  document.getElementById('bottom-nav-promos')?.addEventListener('click', () => {
    appStore.setCategory('promos');
  });
}

function setupDemoBanner(): void {
  const banner = document.getElementById('demo-preview-banner');
  const textEl = document.getElementById('demo-preview-text');
  if (!banner || !textEl) return;

  if (BRAND_CONFIG.isDemoPreview) {
    textEl.textContent = BRAND_CONFIG.demoBannerText;
    banner.hidden = false;
  } else {
    textEl.textContent = '';
    banner.hidden = true;
  }
}

function bootstrap(): void {
  const appStore = new AppStore();
  const cartStore = new CartStore();

  hydratePictograms(document);
  setupDemoBanner();
  setupNavigation(appStore);
  mountBranchSelector(appStore);

  const openProductModal = mountProductModal(cartStore);
  mountMenuCatalog(appStore, cartStore, openProductModal);
  mountRollBuilderModal(cartStore);
  mountCartDrawer(appStore, cartStore);
  mountPwaSupport();
}

document.addEventListener('DOMContentLoaded', bootstrap);
