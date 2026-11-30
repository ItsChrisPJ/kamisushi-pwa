# Reglas y Estructura del Proyecto — KamiSushi PWA

Este archivo define las directrices obligatorias de arquitectura, calidad, diseño UI/UX y verificación para todos los agentes de IA (Antigravity, Claude Code, Gemini) que trabajen en **KamiSushi PWA**.

---

## 1. Integridad de Ramas y Git
- No reescribir historial publicado (`git push --force` prohibido).
- Toda modificación debe pasar `pnpm check`, `pnpm test` y `pnpm build` antes de considerarse terminada o fusionarse a `main`.
- Al cerrar una sesión con cambios importantes, actualizar `docs/colab/estado.md` y `docs/colab/mapa-simbolos.md`.

---

## 2. Seguridad y Saneamiento Frontend
- **Cero secretos en el cliente:** Este proyecto es una PWA estática de carta y pedidos por WhatsApp; nunca incluir tokens, API keys privadas ni credenciales bancarias reales no autorizadas en `src/` o `public/`.
- **Prevención XSS:** Todo texto dinámico proveniente de catálogos externos, sugerencias de direcciones (Nominatim) o entrada de usuario debe pasar por `escapeHtml()` (`src/utils/sanitize.ts`) o asignarse vía `.textContent`.
- **Service Worker seguro:** `public/sw.js` solo cachea respuestas `GET` del mismo origen con `status === 200`. Nunca cachear endpoints externos (Nominatim/OSRM) ni HTML obsoleto.

---

## 3. Reglas de Negocio de KamiSushi
1. **Multi-sucursal con respaldo manual:**
   - El cliente puede detectar su sucursal más cercana mediante geolocalización (`src/services/geolocation.ts` + `src/services/branch-locator.ts`).
   - Ante denegación de permiso, contexto inseguro o falta de señal GPS, la interfaz nunca bloquea el pedido: informa claramente y enfoca el selector manual de sucursales.
2. **Cotización de despacho resiliente:**
   - La tarifa de envío se calcula desde las coordenadas de la **sucursal activa**, usando ruta OSRM con fallback automático a distancia geodésica (Haversine × 1.3) si OSRM falla o expira.
3. **Pedido ordenado por WhatsApp:**
   - `src/services/order-message.ts` es la única fuente de formato del mensaje de WhatsApp e incluye siempre la sucursal destino, detalle numerado, desglose de totales, modalidad, dirección/notas y medio de pago.
   - Siempre ofrecer "Copiar resumen del pedido" como respaldo por si el dispositivo no abre WhatsApp.
4. **Datos de ejemplo marcados:**
   - Mientras no se carguen las direcciones, coordenadas y teléfonos definitivos de KamiSushi, todas las sucursales placeholder mantienen `isPlaceholderData: true` y comentario `TODO(KAMISHUSHI-DATA)`.

---

## 4. Estructura de Directorios
```text
├── index.html                  # Documento principal PWA
├── public/                     # Assets estáticos (assets/*.webp, iconos, manifest, sw.js)
├── src/
│   ├── config/                 # Marca, sucursales y carta/builder
│   ├── types/                  # Contratos de dominio TypeScript
│   ├── utils/                  # Formateo CLP, búsqueda sin tildes, sanitización
│   ├── services/               # Geolocalización, localizador, delivery y WhatsApp
│   ├── state/                  # CartStore y AppStore observables
│   ├── components/             # Módulos UI accesibles y diálogos nativos
│   ├── styles/                 # CSS mobile-first modular (tokens, base, layout, components)
│   └── main.ts                 # Bootstrap de la aplicación
├── tests/                      # Suite unitaria y de contrato (node --test)
├── docs/                       # Documentación técnica, UI/UX y coordinación colab/
└── .agents/                    # Reglas y skills específicas de KamiSushi
```

---

## 5. Flujo de Verificación Obligatorio
Antes de finalizar cualquier tarea, ejecutar y verificar en verde:
1. `pnpm check` → 0 errores TypeScript.
2. `pnpm test` → 100% de pruebas en verde (`node --test tests/*.test.ts`).
3. `pnpm build` → Compilación limpia en `dist/` sin rutas rotas.
4. Actualizar `docs/colab/estado.md` con lo realizado y verificado.

---

## 6. Pensamiento Crítico Obligatorio (Anti-Sycophancy / Failure-First)
- **Cero complacencia:** Evaluar cada propuesta técnicamente antes de implementarla (ver `.agents/rules/anti-sycophancy.md`).
- **Enfoque Failure-First:** Antes de editar, identificar condiciones de carrera (búsquedas concurrentes con `AbortController`), fallos de permisos/red (GPS denegado, OSRM caído, `localStorage` corrupto) y regresiones táctiles en móvil (`320px`–`430px`).
