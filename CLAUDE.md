# Reglas y Estructura del Proyecto — KamiSushi PWA

Directrices obligatorias de arquitectura, calidad, diseño UI/UX y verificación para Claude Code en **KamiSushi PWA**.

---

## 1. Integridad de Ramas y Git
- Prohibido `git push --force`.
- Todo cambio debe aprobar `pnpm check`, `pnpm test` y `pnpm build` antes de considerarse listo o fusionarse a `main`.

---

## 2. Seguridad y Saneamiento Frontend
- **Cero credenciales o secretos en `src/` o `public/`.**
- Todo render dinámico con datos externos (ej. sugerencias de Nominatim) debe sanitizarse con `escapeHtml()` de `src/utils/sanitize.ts`.
- `public/sw.js` cachea únicamente peticiones `GET` del mismo origen con `status === 200`.

---

## 3. Reglas de Negocio de KamiSushi
1. **Sucursal más cercana + respaldo manual:** Detección por `navigator.geolocation` + Haversine en `src/services/branch-locator.ts`, con fallback inmediato al selector manual sin bloquear el flujo de compra.
2. **Despacho por sucursal:** El cálculo parte siempre desde la sucursal seleccionada (`src/services/delivery.ts`), con respaldo Haversine si OSRM no responde.
3. **Mensaje WhatsApp canónico:** Centralizado en `src/services/order-message.ts`, validado previamente con `validateOrderPayload()`.
4. **Placeholder Data:** Sucursales de ejemplo identificadas con `isPlaceholderData: true` hasta recibir datos oficiales de KamiSushi.

---

## 4. Estructura de Directorios
- `src/config/`: `brand.ts`, `branches.ts`, `menu.ts`.
- `src/services/`: `geolocation.ts`, `branch-locator.ts`, `delivery.ts`, `order-message.ts`.
- `src/state/`: `app-store.ts`, `cart-store.ts`.
- `src/components/`: UI modular (`BranchSelector`, `MenuCatalog`, `ProductModal`, `RollBuilderModal`, `CartDrawer`, `FormValidation`, `DialogHelpers`, `Toast`, `PwaInstallBanner`, `icons`).
- `src/styles/`: `tokens.css`, `base.css`, `layout.css`, `components.css`.
- `tests/`: pruebas automatizadas con `node --test`.
- `docs/colab/`: `reglas.md`, `plan.md`, `estado.md`, `mapa-simbolos.md`.

---

## 5. Flujo de Verificación Obligatorio
1. `pnpm check`
2. `pnpm test`
3. `pnpm build`
4. Actualizar `docs/colab/estado.md`.

---

## 6. Pensamiento Crítico (Failure-First)
Aplicar `.agents/rules/anti-sycophancy.md`: validar primero modos de fallo (GPS bloqueado, OSRM lento, carreras de tipeo en direcciones, viewport móvil estrecho, foco/cierre en `<dialog>`) antes de implementar.
