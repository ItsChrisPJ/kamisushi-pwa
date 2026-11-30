# Plan de Reestructuración y Evolución — KamiSushi PWA

---

### Fase 1: Migración Base del prototipo → KamiSushi (COMPLETADA ✅)
- [x] Mover assets estáticos a `public/` y limpiar scripts/archivos heredados del prototipo.
- [x] Configurar Vite + TypeScript estricto (`package.json`, `tsconfig.json`, `vite.config.ts`, `vercel.json`).
- [x] Actualizar `public/manifest.webmanifest`, `public/sw.js`, `public/robots.txt` y `public/sitemap.xml` a KamiSushi.

---

### Fase 2: Arquitectura Modular y Lógica Multi-Sucursal (COMPLETADA ✅)
- [x] Definir tipos de dominio en `src/types/domain.ts`.
- [x] Centralizar configuración en `src/config/brand.ts`, `src/config/branches.ts` y `src/config/menu.ts`.
- [x] Implementar servicios desacoplados: `geolocation.ts`, `branch-locator.ts`, `delivery.ts`, `order-message.ts`.
- [x] Implementar stores observables: `CartStore` y `AppStore`.
- [x] Construir componentes UI accesibles con `<dialog closedby="any">` y validación `:user-invalid`.

---

### Fase 3: Documentación, Skills y Verificación (COMPLETADA ✅)
- [x] Replicar estructura documental y de coordinación de `ANGELA CAFEAMOR` (`AGENTS.md`, `CLAUDE.md`, `.agents/`, `docs/colab/`).
- [x] Crear skill y guía UI/UX mobile-first para PWA.
- [x] Crear suite de pruebas en `tests/*.test.ts` y verificar `pnpm check && pnpm test && pnpm build`.

---

### Fase 4: Carga de Datos Oficiales de KamiSushi (PENDIENTE — Requiere Cliente ⏳)
- [ ] Reemplazar coordenadas, direcciones, horarios y teléfonos WhatsApp reales de cada sucursal en `src/config/branches.ts`.
- [ ] Actualizar datos bancarios reales de transferencia por sucursal.
- [ ] Confirmar dominio final, redes sociales, logo/iconos definitivos y catálogo/precios vigentes.
- [ ] Renombrar carpeta local del repositorio y actualizar remoto Git tras cerrar el workspace actual.
