# Flujo de Pedidos, Sucursales y Despacho — KamiSushi PWA

Documentación técnica del flujo end-to-end desde la selección de sucursal hasta el envío del pedido por WhatsApp.

---

## 1. Selección de Sucursal (Geolocalización + Respaldo Manual)

1. **Estado inicial:** `AppStore` restaura `kamisushi:selected-branch:v1` desde `localStorage` o selecciona la sucursal por defecto (`getDefaultBranch()` en `src/config/branches.ts`).
2. **Detección automática (`Detectar cercana`):**
   - `requestBrowserPosition()` (`src/services/geolocation.ts`) verifica:
     - Entorno de navegador válido.
     - Contexto seguro (`window.isSecureContext` o `localhost`/`127.0.0.1`).
     - Soporte de `navigator.geolocation`.
   - Si entrega coordenadas, `findNearestBranch()` (`src/services/branch-locator.ts`) calcula la distancia geodésica (Haversine) contra todas las sucursales activas, ordena de menor a mayor y selecciona la más cercana.
3. **Respaldo manual garantizado:**
   - Si el usuario deniega permisos (`PERMISSION_DENIED`), no hay señal (`POSITION_UNAVAILABLE`), expira el tiempo (`TIMEOUT`) o navega sin HTTPS (`INSECURE_CONTEXT`), la UI muestra un mensaje claro en `#branch-geo-feedback`, dispara un toast informativo y mueve el foco al `<select id="branch-select">` para selección manual inmediata.
   - El cliente también puede cambiar de sucursal desde las tarjetas de `#sucursales` o directamente dentro del carrito (`#cart-branch-select`).

---

## 2. Horarios en Vivo (`America/Santiago`)

- `getBranchOpenStatus()` utiliza `Intl.DateTimeFormat(..., { timeZone: 'America/Santiago' }).formatToParts(date)` para obtener día de semana y minutos exactos en hora chilena, evitando fallos de parseo dependientes del idioma del navegador.
- Informa si la sucursal está abierta (con hora de cierre) o cerrada (con el próximo día y hora de apertura).

---

## 3. Cotización de Despacho y Respaldo OSRM → Haversine

1. **Retiro en local (`pickup`):** Costo `$0`, muestra dirección exacta de la sucursal activa y oculta campos de dirección de despacho.
2. **Despacho a domicilio (`delivery`):**
   - Autocompletado con Nominatim (`searchChileAddresses`), protegido por debounce (`400ms`) + `AbortController` para descartar respuestas obsoletas.
   - Al elegir una dirección sugerida o cambiar de sucursal, `quoteDeliveryForAddress()` consulta la ruta real por calle vía **OSRM** entre la sucursal activa y el destino.
   - **Respaldo ante caída de OSRM:** Si OSRM falla o supera el timeout (`5.5s`), calcula `distancia Haversine × 1.3` para estimar el tramo tarifario y no bloquear el pedido.
   - **Precisión en cambios de cantidad y cálculos en vuelo:** Cada `DeliveryQuote` conserva los metros exactos (`distanceMeters`) y usa `recalculateDeliveryQuoteForSubtotal()` al variar el carrito para evitar saltos por redondeo en el borde de un tramo. Además, `quoteDeliveryForAddress()` evalúa el subtotal vigente al finalizar la consulta de red (incluyendo cambios hechos mientras mostraba `Calculando…`), por lo que el umbral de envío gratis se aplica de inmediato sin esperar otro clic.
   - **Envío gratis por umbral:** Si `subtotal >= branch.freeShippingThreshold`, el costo pasa a `$0`.
   - **Fuera de cobertura (`> maxDistanceKm`):** Bloquea el envío a domicilio con mensaje claro sugiriendo retiro en local o cambio de sucursal.

---

## 4. Bloqueo Seguro, Blindaje de Transferencias, Validación y WhatsApp

`validateOrderPayload()` y `buildWhatsAppOrderMessage()` (`src/services/order-message.ts`) verifican y estructuran el mensaje:
1. **Bloqueo mientras haya datos de ejemplo:** Si la sucursal activa tiene `isPlaceholderData: true`, `validateOrderPayload()` rechaza el pedido y `CartDrawer` muestra un aviso visible (`#cart-placeholder-warning`) manteniendo deshabilitados los botones de enviar por WhatsApp y copiar resumen hasta confirmar los datos reales del local.
2. **Blindaje de transferencias no verificadas:** Si la sucursal activa tiene `hasVerifiedTransferDetails: false` (detectado automáticamente por `auditBranchTransferAnomalies()` mediante RUT Módulo 11 y cruce de cuentas/RUT repetidos), al seleccionar `"Transferencia Bancaria"` se ocultan los datos bancarios inconsistentes, se ofrece contacto directo por WhatsApp con el local y se bloquea el checkout hasta elegir pago presencial (`Débito / Crédito`, `Efectivo al Recibir`, `JUNAEB / PLUXEE`).
3. Encabezado KamiSushi + timestamp Chile (sin texto del banner `BRAND_CONFIG.isDemoPreview`).
4. Sucursal destino: nombre, comuna, dirección, mapa y cómo se asignó (ubicación, elección del cliente o preselección). No se incluyen las coordenadas del cliente.
5. Lista numerada de productos (`Nx Nombre -> $Subtotal`).
6. Resumen de pago (`Subtotal`, `Despacho` con distancia/modalidad, `TOTAL`).
7. Datos de entrega (nombre del cliente, dirección/notas o retiro presencial, medio de pago).

Si el navegador bloquea la ventana emergente de WhatsApp, el usuario dispone del botón **"Copiar resumen del pedido"** para pegarlo manualmente.

---

## 5. Catálogo Real y Ajustes Operativos Menores (`TODO(KAMISHUSHI-OPS)`)

El catálogo actual en `src/config/branches.ts` (alimentado desde `src/config/branches-raw.ts`) carga las **96 sucursales reales de KamiSushi en Chile** con `isPlaceholderData: false`, dirección, coordenadas, WhatsApp de pedidos y datos bancarios por local.

Los canales generales de atención al cliente (`+56 9 3446 4720` y `servicioalcliente@sushikamisushi.cl`) viven separados en `BRAND_CONFIG.customerService` (`src/config/brand.ts`) y en el `<footer>` de `index.html`, sin mezclarse con los WhatsApp de despacho/retiro de cada local.

Puntos operativos menores marcados con `TODO(KAMISHUSHI-OPS)` para ajuste fino con KamiSushi:
- Confirmar el número de cuenta corriente para transferencias de la sucursal **Valdivia** (no incluido en el JSON de origen).
- Ajustar horarios particulares por local si alguno difiere de `STANDARD_SCHEDULE`.
- Ajustar tramos tarifarios, radio máximo (`9.5 km`) o monto mínimo de envío gratis (`$25.000`) por zona/región si difieren del estándar.
- Confirmar la carta y precios definitivos en `src/config/menu.ts`.
