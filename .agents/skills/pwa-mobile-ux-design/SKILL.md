---
name: pwa-mobile-ux-design
description: Guía operativa de diseño UI/UX mobile-first para PWA (jerarquía visual, contraste WCAG AA, espaciado, componentes táctiles >= 44px, diálogos nativos, safe-areas y consistencia estética). Usar al diseñar o auditar pantallas de KamiSushi PWA.
metadata:
  origin: KamiSushi-Design-System
---

# Skill: Diseño UI/UX Mobile-First para PWA (KamiSushi)

Estándar visual y de interacción para que cada pantalla de KamiSushi PWA se sienta nativa, rápida, legible y cómoda con una sola mano en smartphones (`320px` a `430px`) sin sacrificar claridad en escritorio.

---

## 1. Principios de Jerarquía Visual
1. **Una acción principal por bloque:** En hero, tarjeta de producto y carrito debe distinguirse al instante qué es acción primaria (`--brand-primary`), acción secundaria (`glass-btn-secondary`) y dato de precio (`--accent-gold`).
2. **Escala tipográfica fluida:** Usar `clamp()` para titulares (`h1` `2.1rem`–`3.6rem`, `h2` `1.75rem`–`2.75rem`) y mantener cuerpo legible en `16px` (`line-height: 1.55`) para evitar zoom automático de iOS en inputs (`>= 16px` o `0.95rem`–`1rem` en campos críticos).
3. **Densidad controlada:** Máximo 2 líneas truncadas para descripciones de producto en grilla (`-webkit-line-clamp: 2`); el detalle completo vive en el modal de producto.

---

## 2. Contraste y Paleta Cohesiva (WCAG AA)
- **Fondos estratificados:**
  - Base: `#09090d` (`--bg-pure`)
  - Elevado: `#14141b` (`--bg-elevated`)
  - Tarjeta: `#191922` (`--bg-card`)
- **Textos con contraste verificado:**
  - Principal: `#f8f9fa` (`--text-main`)
  - Secundario: `rgba(248, 249, 250, 0.74)` (`--text-muted`) — evitar opacidades `< 0.6` en texto informativo.
  - Deshabilitado/hints: `rgba(248, 249, 250, 0.56)` (`--text-dim`).
- **Estados semánticos nunca solo por color:** Acompañar éxito, advertencia y error con icono o texto explícito (nunca cambiar solo el borde sin mensaje visible).

---

## 3. Ergonomía Táctil y Thumb Zone
- **Tamaño mínimo táctil (`--touch-min: 44px`):** Todo botón, tab de categoría, opción de delivery, selector, enlace de nav y botón de cierre debe medir al menos `44×44px` de área interactiva.
- **Separación entre controles:** Mínimo `8px`–`12px` entre botones adyacentes (`+` / `−` / eliminar en carrito, radios de despacho/retiro) para prevenir toques accidentales.
- **Barra inferior móvil (`bottom-nav`):**
  - Visible en `<= 768px` con máximo 4 destinos reales de alto valor (Carta, Promos, Sucursales, Pedido).
  - Respetar `env(safe-area-inset-bottom)` para iPhone/Android con barra gestual.
  - Agregar `padding-bottom` compensatorio al `<footer>` y posicionar los `toast` por encima de la `bottom-nav`.

---

## 4. Espaciado, Scroll y Sticky Sin Bloqueos
- Usar `overflow-x: clip` en `html` y `body` (nunca `overflow-x: hidden`, que rompe `position: sticky`).
- Tabs de categorías horizontales en móvil (`flex-nowrap`, `overflow-x: auto`, `scrollbar-width: none`) con `position: sticky` debajo de la navbar flotante.
- Evitar efectos 3D por `mousemove` en tarjetas de catálogo: generan saltos visuales y consumo innecesario en móvil.

---

## 5. Diálogos Nativos y Formularios PWA
- **Diálogos (`<dialog closedby="any">`):**
  - Abrir siempre con `showModal()` para foco atrapado y top-layer nativo.
  - Contener scroll con `dialog:modal { overscroll-behavior: contain; }` y `dialog::backdrop { overflow: hidden; overscroll-behavior: contain; }` sin mutar `body.style.overflow`.
  - Mantener botón `×` visible (`44×44px`) y fallback JS `getBoundingClientRect()` para Safari.
- **Formularios accesibles:**
  - Colocar hints (`.field-hint`) **encima** del input para que el teclado móvil o autofill no los tape.
  - Mostrar errores únicamente tras interacción (`:user-invalid` + `.user-invalid-fallback`) con `aria-invalid` y `aria-describedby` dinámicos.

---

## 6. Checklist Visual Antes de Entregar
- [ ] ¿Se lee limpio en `320px`, `390px`, `768px` y `1280px` sin scroll horizontal?
- [ ] ¿Todos los botones y tabs cumplen `>= 44px` de alto táctil?
- [ ] ¿La `bottom-nav` respeta `safe-area-inset-bottom` y no tapa el footer?
- [ ] ¿Los modales cierran con Escape, botón `×` y clic fuera del panel?
- [ ] ¿Se respeta `prefers-reduced-motion`?
