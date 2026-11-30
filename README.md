# KamiSushi — Carta Digital & Pedidos PWA Multi-Sucursal

Aplicación web progresiva (PWA) mobile-first para **KamiSushi**, construida con Vite y TypeScript estricto. Permite explorar la carta, personalizar rolls/sushiburgers/gohan, detectar automáticamente la sucursal más cercana (con respaldo manual inmediato), cotizar despacho por distancia desde la sucursal activa y enviar el pedido ordenado directamente por WhatsApp.

---

## Arquitectura y Organización

El proyecto sigue una separación estricta por responsabilidades bajo `src/`, replicando los estándares de documentación y coordinación de equipo:

- **`src/config/`**: Configuración declarativa de marca (`brand.ts`), catálogo multi-sucursal (`branches.ts`) y carta/builder (`menu.ts`).
- **`src/types/`**: Contratos de dominio en TypeScript estricto (`domain.ts`).
- **`src/services/`**: Lógica pura y clientes resilientes:
  - `geolocation.ts`: Solicitud de ubicación con detección de contexto seguro y mensajes accionables ante errores o permisos denegados.
  - `branch-locator.ts`: Distancia geodésica (Haversine), ranking de sucursales y cálculo horario en `America/Santiago`.
  - `delivery.ts`: Autocompletado con Nominatim (`AbortController`), cotización de ruta con OSRM y fallback automático Haversine × `1.3`.
  - `order-message.ts`: Validación del pedido y generación canónica del mensaje de WhatsApp.
- **`src/state/`**: Stores observables desacoplados del DOM (`CartStore` con persistencia segura en `localStorage` y `AppStore`).
- **`src/components/`**: Componentes de interfaz modulares, diálogos nativos `<dialog closedby="any">` y validación accesible post-interacción (`:user-invalid`).
- **`src/styles/`**: CSS modular mobile-first (`tokens.css`, `base.css`, `layout.css`, `components.css`).
- **`public/`**: Recursos estáticos, iconos PWA, `manifest.webmanifest`, `sw.js`, `robots.txt` y `sitemap.xml`.
- **`docs/` y `.agents/`**: Documentación del flujo de sucursales/pedidos, guía UI/UX PWA, skills de diseño/arquitectura y pizarra de coordinación en `docs/colab/`.

---

## Desarrollo Local

Requiere **Node.js >= 22.12** y **pnpm**.

```sh
pnpm install
pnpm dev
```

Otros scripts disponibles:

```sh
pnpm check     # Verificación estricta de tipos TypeScript
pnpm test      # Pruebas unitarias y de contrato con node --test
pnpm build     # Compilación de producción en dist/
pnpm preview   # Vista previa del build generado
pnpm verify    # Ejecuta check + test + build en secuencia
```

---

## Paso a Producción y Datos Operativos

El catálogo (`src/config/branches-raw.ts` + `src/config/branches.ts`) ya contiene las **96 sucursales oficiales** de KamiSushi con direcciones, coordenadas, WhatsApp y medios de pago. Antes del lanzamiento comercial definitivo:

1. **Desactivar el banner de vista previa comercial (`src/config/brand.ts`):**
   - Una vez confirmados los horarios reales por local y los tramos/tarifas definitivos de despacho, cambia `isDemoPreview: true` a `isDemoPreview: false` en `BRAND_CONFIG` para ocultar el banner informativo superior `#demo-preview-banner`.
2. **Reactivar transferencias en los 8 locales con datos por verificar:**
   - La auditoría automática (`auditBranchTransferAnomalies` + `isValidChileanRut` Módulo 11) protege el checkout bloqueando `"Transferencia Bancaria"` en `patiocentro`, `rancagua`, `laflorida`, `laflorida2`, `lampa`, `elbosque2`, `laserena` y `valdivia` hasta que KamiSushi confirme sus cuentas/RUT únicos, mientras mantiene activos los pagos presenciales (`Débito / Crédito`, `Efectivo al Recibir`, `JUNAEB / PLUXEE`).
   - Al corregir esos registros en `src/config/branches-raw.ts` (`account`, `dni`, `legal`), `hasVerifiedTransferDetails` pasa automáticamente a `true` sin editar lógica de UI.
3. **Ajuste fino por sucursal (`src/config/branches.ts` / `src/config/menu.ts`):**
   - Confirmar excepciones a `STANDARD_SCHEDULE` y `DEFAULT_DELIVERY_TIERS` (`TODO(KAMISHUSHI-OPS)`), además de precios vigentes en `src/config/menu.ts`.

---

## Documentación Adicional

- [Flujo de Pedidos y Sucursales](docs/flujo-pedidos-sucursales.md)
- [Guía de Diseño UI/UX Mobile-First PWA](docs/guia-diseno-ui-ux-pwa.md)
- [Reglas del Proyecto](docs/colab/reglas.md)
- [Mapa de Símbolos](docs/colab/mapa-simbolos.md)
- [Estado Actual](docs/colab/estado.md)
