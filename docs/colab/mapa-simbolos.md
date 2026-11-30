# Mapa de Navegación Rápida y Símbolos — KamiSushi PWA

> **Propósito:** Índice directo para ubicar módulos, responsabilidades y funciones clave sin hacer búsquedas globales innecesarias.

---

## 1. Configuración y Tipos (`src/types/`, `src/config/`)

| Archivo | Responsabilidad | Símbolos Clave |
| :--- | :--- | :--- |
| `src/types/domain.ts` | Contratos del dominio | `BranchConfig` (`hasVerifiedTransferDetails`, `transferValidationWarning`), `MenuItem`, `CartItem`, `DeliveryQuote`, `OrderPayload`, `OrderValidationErrors` (`transferPayment`), `GeolocationFailure` |
| `src/config/brand.ts` | Constantes globales de marca, atención al cliente y modo demo | `BRAND_CONFIG` (`isDemoPreview`, `demoBannerText`) |
| `src/config/branches-raw.ts` | Catálogo crudo de 96 sucursales oficiales KamiSushi | `RAW_KAMI_BRANCHES`, `RawKamiBranch` |
| `src/config/branches.ts` | Normalización de 96 locales, validación bancaria Módulo 11, agrupación `<optgroup>`, horarios y tarifas | `BRANCHES`, `isValidChileanRut`, `auditBranchTransferAnomalies`, `UNVERIFIED_TRANSFER_USER_MESSAGE`, `getActiveBranches`, `getDefaultBranch`, `getBranchById`, `groupBranchesForSelect`, `renderGroupedBranchOptionsHtml`, `normalizeWhatsappPhone` |
| `src/config/menu.ts` | Carta oficial y opciones del builder | `MENU_CATEGORIES`, `MENU_ITEMS`, `BUILDER_CONFIG` |

---

## 2. Servicios de Negocio (`src/services/`, `src/utils/`)

| Archivo | Responsabilidad | Símbolos Clave |
| :--- | :--- | :--- |
| `src/services/geolocation.ts` | Permisos GPS y manejo tipado de fallos | `requestBrowserPosition`, `mapGeolocationError`, `GeolocationServiceError` |
| `src/services/branch-locator.ts` | Distancia geodésica, ranking y horario Chile | `calculateHaversineDistanceKm`, `rankBranchesByDistance`, `findNearestBranch`, `getBranchOpenStatus` |
| `src/services/delivery.ts` | Autocompletado Nominatim + OSRM + fallback Haversine | `searchChileAddresses`, `quoteDeliveryForAddress`, `computeDeliveryQuoteByMeters`, `recalculateDeliveryQuoteForSubtotal` |
| `src/services/order-message.ts` | Validación y formato ordenado para WhatsApp | `validateOrderPayload`, `buildWhatsAppOrderMessage`, `buildWhatsAppUrl` |
| `src/utils/format.ts` | Moneda CLP, búsqueda sin tildes, hora Chile | `formatCLP`, `normalizeSearchText`, `formatMinutesToHHMM`, `formatChileDateTime` |
| `src/utils/sanitize.ts` | Escape HTML anti-XSS y teléfonos | `escapeHtml`, `sanitizePhone` |

---

## 3. Estado y Componentes UI (`src/state/`, `src/components/`)

| Archivo | Responsabilidad | Símbolos Clave |
| :--- | :--- | :--- |
| `src/state/cart-store.ts` | Carrito observable + `localStorage` seguro | `CartStore` |
| `src/state/app-store.ts` | Sucursal activa, geo-estado, filtros y despacho | `AppStore` |
| `src/state/branch-detection.ts` | GPS → Haversine → sucursal destino, respetando la elección manual | `createBranchDetector` |
| `src/components/BranchSelector.ts` | Selector de sucursal, botón geo y tarjetas locales | `mountBranchSelector` |
| `src/components/MenuCatalog.ts` | Tabs de categoría, búsqueda y grilla de productos | `mountMenuCatalog` |
| `src/components/ProductModal.ts` | Modal `<dialog>` de detalle de producto | `mountProductModal` |
| `src/components/RollBuilderModal.ts` | Wizard de 5 pasos "Arma tu Antojo" | `mountRollBuilderModal` |
| `src/components/CartDrawer.ts` | Drawer `<dialog>`, dirección, pago y envío WhatsApp | `mountCartDrawer` |
| `src/components/DialogHelpers.ts` | Apertura/cierre `<dialog>` + fallback `closedby` | `openModalDialog`, `closeModalDialog`, `wireDialogLightDismiss` |
| `src/components/FormValidation.ts` | `:user-invalid` + ARIA + `WeakMap` fallback | `initAccessibleValidation`, `setFieldError` |
| `src/components/Toast.ts` | Región `aria-live="polite"` única | `showToast` |
| `src/components/PwaInstallBanner.ts` | Registro de `sw.js` y `beforeinstallprompt` | `mountPwaSupport` |

---

## 4. Estilos (`src/styles/`)

| Archivo | Alcance |
| :--- | :--- |
| `src/styles/tokens.css` | Paleta oscura KamiSushi, radios, fuentes y `--touch-min: 44px` |
| `src/styles/base.css` | Reset, accesibilidad, `:user-invalid`, contención scroll `<dialog>` |
| `src/styles/layout.css` | Navbar flotante, hero bento, footer y `bottom-nav` móvil |
| `src/styles/components.css` | Botones, tarjetas, selector de sucursal, wizard, drawer y toasts |
