---
name: kamisushi-architecture
description: Directrices maestras de arquitectura, separación de responsabilidades, manejo de sucursales, flujo de pedido y verificación para KamiSushi PWA.
metadata:
  origin: KamiSushi-Project-Specialist
---

# Especialista en Arquitectura: KamiSushi PWA

Esta skill gobierna cualquier modificación en **KamiSushi PWA**, asegurando separación clara de capas, tipado estricto en TypeScript y resiliencia ante fallos de red o permisos.

## 1. Separación por Responsabilidades
- **`src/config/`**: Datos declarativos (marca, sucursales, carta y builder). Ninguna lógica de DOM aquí.
- **`src/services/`**: Funciones puras y clientes de API con timeout/abort (`geolocation.ts`, `branch-locator.ts`, `delivery.ts`, `order-message.ts`). Probables en Node sin navegador.
- **`src/state/`**: Stores observables (`CartStore`, `AppStore`) desacoplados del DOM.
- **`src/components/`**: Renderizado, accesibilidad, eventos y conexión con los stores.
- **`src/styles/`**: Diseño mobile-first por capas (`tokens.css` → `base.css` → `layout.css` → `components.css`).

## 2. Reglas de Sucursales y Delivery
- Toda cotización de envío debe usar las coordenadas de la **sucursal activa** (`AppStore.getSelectedBranch()`).
- Si la geolocalización falla (`PERMISSION_DENIED`, `TIMEOUT`, `INSECURE_CONTEXT`, `UNSUPPORTED`), el flujo debe degradar con elegancia al selector manual sin mensajes crípticos ni bloqueos.
- Si OSRM falla o expira, aplicar fallback automático con Haversine × `1.3` indicando que la tarifa es estimada.

## 3. Compatibilidad con `node --test`
- Usar únicamente sintaxis TypeScript borrable (`erasableSyntaxOnly: true`, sin `enum` ni parameter properties) e imports relativos con extensión `.ts` para ejecutar las pruebas directamente en Node 22/24/26+.

## 4. Definition of Done
1. `pnpm check` (0 errores)
2. `pnpm test` (100% en verde)
3. `pnpm build` (build limpio en `dist/`)
4. `docs/colab/estado.md` actualizado si corresponde a un hito.
