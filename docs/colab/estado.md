# Estado Actual de la Tarea (Pizarra de Handoff)

**Última actualización:** 2026-11-30  
**Estado:** Demo comercial lista para presentación y paso a producción controlado (`pnpm check`, `pnpm test` 50/50, `pnpm build` en verde).

---

### 🔒 Blindaje Financiero de Transferencias y Modo Demo (2026-11-30) ✅
- **Validación automática RUT Módulo 11 y conflictos cruzados (`src/config/branches.ts`):**
  - `isValidChileanRut()` + `auditBranchTransferAnomalies()` validan las 96 sucursales automáticamente: **88 sucursales** quedan con `hasVerifiedTransferDetails: true` y **8 sucursales** quedan protegidas con `hasVerifiedTransferDetails: false` y `transferValidationWarning`:

| Sucursal(es) | Anomalía detectada | Comportamiento en Checkout |
| :--- | :--- | :--- |
| `patiocentro` y `rancagua` | Misma cuenta Itaú `222799603` con razón social y RUT distintos | Bloquea envío directo con Transferencia; permite Efectivo/Débito/JUNAEB y enlace directo a WhatsApp del local |
| `laflorida` y `laflorida2` | Misma cuenta Itaú `221380842` con razón social y RUT distintos | Bloquea envío directo con Transferencia; permite Efectivo/Débito/JUNAEB |
| `lampa` y `elbosque2` | Mismo RUT `78025265-0` con razones sociales distintas | Bloquea envío directo con Transferencia; permite Efectivo/Débito/JUNAEB |
| `laserena` | RUT `76469865-3` con dígito verificador inválido (Módulo 11 espera `7`) | Bloquea envío directo con Transferencia; permite Efectivo/Débito/JUNAEB |
| `valdivia` | Sin número de cuenta bancaria en el JSON origen | Bloquea envío directo con Transferencia; permite Efectivo/Débito/JUNAEB |

  - Al corregir esos 8 registros en `src/config/branches-raw.ts`, `applyTransferVerification()` los habilita automáticamente sin tocar código de UI.
- **Refinamiento de direcciones y etiquetas (`src/config/branches.ts`):**
  - Tildes agregadas en apellidos/nombres de calles (`María`, `José`, `Errázuriz`, `Larraín`, `Raúl`, `Henríquez`, `Martín`, `Rodríguez`, `Román`, `Valdés`, `O'Higgins`) sin cambiar `id` ni `slug`.
  - Desambiguación visual en selector y tarjetas de Concepción: `concepcion2` → `Concepción Centro (Orompello)` y `collao` → `Concepción Collao`.
  - Documentado mediante comentario técnico en `ZONE_ALIASES` que `quintanormal` mantiene `"Zona Oriente"` según el JSON oficial.
- **Modo Vista Previa Comercial (`src/config/brand.ts`, `index.html`, `src/main.ts`):**
  - Banner superior discreto `#demo-preview-banner` controlado por `BRAND_CONFIG.isDemoPreview = true` (`Horarios y tarifas de despacho referenciales sujetos a confirmación operativa`), sin contaminar el mensaje de WhatsApp. Para ocultarlo en producción basta cambiar `isDemoPreview: false`.

---

### Nomenclatura (2026-11-30) ✅
- Direcciones en formato título y con tildes de comuna; zonas unificadas a "Zona X". `branches-raw.ts` queda como llega del backend.
- Las opciones del selector muestran la comuna solo si el nombre no la contiene (`formatBranchOptionLabel`).
- `tests/branding.test.ts` revisa todo el repositorio contra la marca anterior.
- Por confirmar con el cliente: `quintanormal` figura en "Zona Oriente"; "Concepción 2" (`concepcion2`) y "Concepción 2 Collao" (`collao`) se confunden.

---

### Carga de las 96 Sucursales Reales de KamiSushi y Selector Agrupado (2026-11-30) ✅
- **Catálogo real normalizado (`src/config/branches-raw.ts` + `src/config/branches.ts`):**
  - Cargadas las **96 sucursales oficiales** de KamiSushi (Santiago y regiones: Valparaíso, Rancagua, Rengo, Curicó, Talca, Chillán, Concepción, Temuco, Valdivia, Coquimbo, La Serena, San Felipe, Los Andes, Paine).
  - Normalización de `slug`/`id`, `shortName`, `address` (sin `\u00a0`), `commune`, `city`, `zone`, coordenadas reales, enlaces `https://www.google.com/maps/search/?api=1&query=lat,lng`, `whatsappPhone` (`56...`) + `secondaryPhone`, y `transferDetails` (razón social, RUT, banco normalizado y cuenta corriente).
  - `isPlaceholderData: false` en los 96 locales; sucursal por defecto `loprado` (`Kami Sushi Lo Prado`, Casa Matriz `Kami Sushi SpA`).
- **Selector agrupado y UI escalable (`src/components/BranchSelector.ts`, `src/components/CartDrawer.ts`, `index.html`):**
  - `<select id="branch-select">` y `<select id="cart-branch-select">` agrupados mediante `<optgroup>` por Ciudad / Zona (Santiago por zona primero, luego regiones) y ordenados alfabéticamente.
  - Filtro de grupo `#branches-group-filter` en `#sucursales` para navegar las 96 sucursales en móvil sin sobrecargar el DOM.
  - Horarios del `<footer>` (`#footer-branch-hours`) conectados dinámicamente a `activeBranch.scheduleSummary`.
- **Coherencia de marca (`src/config/brand.ts`, `index.html`, `public/robots.txt`, `public/sitemap.xml`):**
  - Dominio oficial `https://www.kamisushi.cl` y canales de atención al cliente (`+56 9 3446 4720` / `servicioalcliente@sushikamisushi.cl`) separados de los teléfonos de pedido por local.
- **Verificación:** `pnpm check` (0 errores), `pnpm test` (39/39 en verde) y `pnpm build` (30 módulos, limpio en `dist/`).

**Pendientes operativos menores (`TODO(KAMISHUSHI-OPS)`):**
- Confirmar si la sucursal `valdivia` tiene número de cuenta corriente para transferencias (el JSON de origen venía sin `account`).
- Confirmar con KamiSushi si alguna sucursal específica tiene horarios diferenciados respecto a la jornada estándar (`STANDARD_SCHEDULE`) o tramos/radios de despacho propios (`DEFAULT_DELIVERY_TIERS`).
- Validar qué locales están temporalmente cerrados en vivo si se requiere reflejar el flag operativo `ready` en tiempo real desde un endpoint futuro.
- Confirmar precios/carta vigentes en `src/config/menu.ts` y probar flujo completo en teléfonos reales (iOS Safari / Android Chrome) bajo HTTPS.
