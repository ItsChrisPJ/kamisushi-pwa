import { UNVERIFIED_TRANSFER_USER_MESSAGE } from '../config/branches.ts';
import { BASE_SAUCE_LABELS, DEFAULT_BASE_SAUCE } from '../config/menu.ts';
import type {
  BranchSelectionSource,
  OrderPayload,
  OrderValidationErrors,
  OrderValidationResult,
} from '../types/domain.ts';
import { formatCLP, formatChileDateTime } from '../utils/format.ts';
import { sanitizePhone } from '../utils/sanitize.ts';

export const BRANCH_ASSIGNMENT_LABELS: Record<BranchSelectionSource, string> = {
  geolocation: 'Más cercana según la ubicación del cliente',
  manual: 'Elegida por el cliente',
  default: 'Preseleccionada (el cliente no la cambió)',
};

export const PLACEHOLDER_BRANCH_WARNING =
  'Esta sucursal aún usa datos de ejemplo por confirmar (dirección, WhatsApp y tarifas reales), por lo que el envío de pedidos está bloqueado.';

/**
 * Valida que el pedido contenga los datos mínimos exigidos antes de generar el mensaje.
 */
export function validateOrderPayload(payload: OrderPayload): OrderValidationResult {
  const errors: Record<string, string> = {};

  if (!payload.items || payload.items.length === 0) {
    errors.cart = 'Tu pedido está vacío. Agrega al menos un producto para continuar.';
  }

  if (!payload.branch || !payload.branch.isActive) {
    errors.branch = 'Selecciona una sucursal activa de KamiSushi.';
  } else if (payload.branch.isPlaceholderData) {
    errors.placeholderBranch = `No es posible enviar pedidos todavía: ${payload.branch.shortName} usa datos de ejemplo por confirmar (dirección, WhatsApp y tarifas reales).`;
  } else if (
    payload.paymentMethod === 'Transferencia Bancaria' &&
    !payload.branch.hasVerifiedTransferDetails
  ) {
    errors.transferPayment =
      payload.branch.transferValidationWarning ?? UNVERIFIED_TRANSFER_USER_MESSAGE;
  }

  if (payload.customerName.trim().length < 2) {
    errors.customerName = 'Ingresa tu nombre (mínimo 2 caracteres) para identificar el pedido.';
  }

  if (payload.deliveryMethod === 'delivery') {
    if (payload.deliveryAddress.trim().length < 5) {
      errors.deliveryAddress =
        'Ingresa tu dirección de entrega (calle y número) para coordinar el despacho.';
    }
    if (payload.deliveryQuote.status === 'calculating') {
      errors.deliveryCoverage =
        'Estamos calculando el despacho desde la sucursal. Espera unos segundos.';
    } else if (payload.deliveryQuote.status === 'out_of_range') {
      errors.deliveryCoverage =
        payload.deliveryQuote.message ||
        'La dirección supera la cobertura máxima de esta sucursal. Puedes retirar en local o cambiar de sucursal.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors: errors as OrderValidationErrors,
  };
}

/**
 * Construye un mensaje ordenado, legible y uniforme para enviar por WhatsApp a la sucursal.
 */
export function buildWhatsAppOrderMessage(payload: OrderPayload): string {
  const itemsSubtotal = payload.items.reduce((acc, item) => acc + item.price * item.qty, 0);
  const extraSauces = (payload.extraSauces ?? []).filter((sauce) => sauce.qty > 0);
  const saucesSubtotal = extraSauces.reduce((acc, sauce) => acc + sauce.price * sauce.qty, 0);
  const subtotal = itemsSubtotal + saucesSubtotal;
  const isDelivery = payload.deliveryMethod === 'delivery';
  const deliveryCost = isDelivery ? payload.deliveryQuote.cost : 0;
  const total = subtotal + deliveryCost;
  const timestamp = formatChileDateTime(payload.timestamp ?? new Date());
  const baseSauceLabel = BASE_SAUCE_LABELS[payload.baseSauce ?? DEFAULT_BASE_SAUCE];

  const lines: string[] = [
    `*¡HOLA ${payload.brandName.toUpperCase()}!*`,
    `Quiero realizar el siguiente pedido web (${timestamp}):`,
    '',
    `*--- SUCURSAL DESTINO ---*`,
    `*Local:* ${payload.branch.name}`,
    `*Comuna:* ${payload.branch.commune}`,
    `*Dirección del local:* ${payload.branch.address}`,
    `*Mapa:* ${payload.branch.googleMapsUrl}`,
    `*Asignación:* ${BRANCH_ASSIGNMENT_LABELS[payload.branchSelectionSource]}`,
    '',
    `*--- DETALLE DEL PEDIDO ---*`,
  ];

  payload.items.forEach((item, index) => {
    const lineTotal = item.price * item.qty;
    lines.push(`${index + 1}. *${item.qty}x* ${item.title} -> _${formatCLP(lineTotal)}_`);
  });

  lines.push('', `*--- SALSAS ---*`);
  lines.push(`- *Cortesía:* ${baseSauceLabel}`);
  if (extraSauces.length > 0) {
    extraSauces.forEach((sauce) => {
      lines.push(`- *${sauce.qty}x* ${sauce.name} -> _${formatCLP(sauce.price * sauce.qty)}_`);
    });
  } else {
    lines.push(`- _Sin salsas extra pagadas_`);
  }

  lines.push('', `*--- RESUMEN DE PAGO ---*`);
  if (saucesSubtotal > 0) {
    lines.push(`- *Productos:* ${formatCLP(itemsSubtotal)}`);
    lines.push(`- *Salsas extra:* ${formatCLP(saucesSubtotal)}`);
  }
  lines.push(`- *Subtotal:* ${formatCLP(subtotal)}`);

  if (!isDelivery) {
    lines.push(`- *Entrega:* Retiro en sucursal (${formatCLP(0)})`);
  } else if (payload.deliveryQuote.status === 'idle' || payload.deliveryQuote.status === 'calculating') {
    lines.push(`- *Despacho:* Por confirmar según dirección`);
  } else if (deliveryCost === 0) {
    const distInfo =
      payload.deliveryQuote.distanceKm !== null ? ` · ${payload.deliveryQuote.distanceKm} km` : '';
    lines.push(`- *Despacho:* ¡GRATIS!${distInfo}`);
  } else {
    const distInfo =
      payload.deliveryQuote.distanceKm !== null ? ` (${payload.deliveryQuote.distanceKm} km)` : '';
    const estTag = payload.deliveryQuote.source === 'haversine' ? ' [estimado]' : '';
    lines.push(`- *Despacho:* ${formatCLP(deliveryCost)}${distInfo}${estTag}`);
  }

  lines.push(`- *TOTAL A PAGAR:* *${formatCLP(total)}*`);
  lines.push('', `*--- DATOS DE CLIENTE Y ENTREGA ---*`);
  lines.push(`*A nombre de:* ${payload.customerName.trim()}`);

  if (!isDelivery) {
    lines.push(`*Modalidad:* Retiro presencial en ${payload.branch.shortName}`);
  } else {
    lines.push(`*Modalidad:* Despacho a domicilio`);
    lines.push(`*Dirección:* ${payload.deliveryAddress.trim()}`);
    if (payload.addressNotes.trim()) {
      lines.push(`*Depto / Casa / Notas:* ${payload.addressNotes.trim()}`);
    }
  }

  lines.push(`*Medio de Pago:* ${payload.paymentMethod}`);
  lines.push('', '¡Muchas gracias! Quedo atento a la confirmación de mi pedido.');

  return lines.join('\n');
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanPhone = sanitizePhone(phone);
  return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`;
}
