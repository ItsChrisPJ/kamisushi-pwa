# Guía de Diseño UI/UX Mobile-First para PWA — KamiSushi

Esta guía documenta el sistema visual y los criterios ergonómicos de **KamiSushi PWA**, alineados con la skill `.agents/skills/pwa-mobile-ux-design/SKILL.md`.

---

## 1. Sistema de Tokens (`src/styles/tokens.css`)

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--bg-pure` | `#09090d` | Fondo base de página |
| `--bg-elevated` | `#14141b` | Navbar, modales, drawer, footer |
| `--bg-card` | `#191922` | Tarjetas de menú e ítems del carrito |
| `--brand-primary` | `#e6192e` | Acciones primarias, badges críticos |
| `--accent-gold` | `#fcc419` | Precios, highlights y foco accesible |
| `--accent-green` | `#2ed573` | Estado abierto y envío gratis |
| `--accent-whatsapp` | `#25d366` | CTA final de envío por WhatsApp |
| `--text-main` | `#f8f9fa` | Títulos y texto principal |
| `--text-muted` | `rgba(248, 249, 250, 0.74)` | Descripciones y etiquetas secundarias |

---

## 2. Jerarquía Visual y Ritmo Espacial
- **Bloque Hero (`#hero`):** Comunica estado en vivo de la sucursal activa, selector de sucursal con botón de geolocalización y CTA directo a la carta.
- **Navegación sticky en móvil:** Las pestañas de categoría (`.filter-tabs`) permanecen accesibles debajo de la barra superior gracias a `overflow-x: clip` en `html, body`.
- **Tarjetas limpias:** Cada tarjeta separa el área clickeable de inspección (`.card-preview-trigger`) del botón rápido de agregado (`+` de `44×44px`), evitando disparos accidentales.

---

## 3. Estándar Táctil y Accesibilidad
- **Mínimo `44×44px`:** Aplicado vía `--touch-min` en `.btn`, `.filter-tab`, `.btn-add`, `.btn-close`, `.delivery-radio-label` y `.bottom-nav-item`.
- **Safe Areas:** `.bottom-nav` y `.cart-footer` incorporan `env(safe-area-inset-bottom)`.
- **Diálogos Nativos (`<dialog closedby="any">`):**
  - Contención de scroll mediante `overscroll-behavior: contain` en `dialog:modal` y `dialog::backdrop` (sin mutar `body.style.overflow`).
  - Fallback JS con `getBoundingClientRect()` para navegadores sin `closedBy`.
- **Validación sin ruido prematuro:**
  - Hints encima de cada campo (`.field-hint`) y errores post-interacción con `:user-invalid` + fallback `WeakMap` + región `aria-live="polite"`.
