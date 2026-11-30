# Reglas Sagradas del Proyecto — KamiSushi PWA

Este archivo define las reglas inmutables que todo agente de IA y desarrollador debe respetar en **KamiSushi PWA**.

---

### 1. Integridad y Verificación Obligatoria
- Prohibido `git push --force` en cualquier rama.
- Ninguna tarea se da por finalizada sin aprobar en verde:
  1. `pnpm check` (0 errores de TypeScript)
  2. `pnpm test` (100% pruebas unitarias/contrato)
  3. `pnpm build` (artefacto limpio en `dist/`)

---

### 2. Seguridad Frontend
- Cero credenciales privadas en `src/` o `public/`.
- Todo texto dinámico insertado en HTML debe usar `escapeHtml()` (`src/utils/sanitize.ts`) o `.textContent`.
- El Service Worker (`public/sw.js`) nunca cachea respuestas no-200 ni APIs externas.

---

### 3. Reglas de Negocio KamiSushi
- **Multi-sucursal:** Toda cotización de despacho, dirección de retiro, datos de transferencia y teléfono de WhatsApp provienen de la sucursal activa (`AppStore.getSelectedBranch()`).
- **Respaldo manual obligatorio:** Si falla la geolocalización o OSRM, el cliente siempre puede elegir sucursal manualmente y cotizar/enviar su pedido sin quedar bloqueado.
- **Formato único de WhatsApp:** Todo pedido se genera mediante `buildWhatsAppOrderMessage()` en `src/services/order-message.ts`.

---

### 4. Protocolo de Trabajo
- Consultar `docs/colab/mapa-simbolos.md` antes de realizar búsquedas globales.
- Aplicar análisis *Failure-First* (`.agents/rules/anti-sycophancy.md`) antes de modificar flujos críticos.
- Registrar hitos completados en `docs/colab/estado.md`.
