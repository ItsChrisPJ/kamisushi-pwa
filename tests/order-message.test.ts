import assert from 'node:assert/strict';
import test from 'node:test';
import { BRAND_CONFIG } from '../src/config/brand.ts';
import { BRANCHES, getBranchById, getDefaultBranch } from '../src/config/branches.ts';
import { createPickupDeliveryQuote } from '../src/services/delivery.ts';
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  validateOrderPayload,
} from '../src/services/order-message.ts';
import { formatCLP } from '../src/utils/format.ts';

test('order-message: las sucursales reales desbloquean el pedido y un placeholder sintético queda bloqueado', () => {
  const realBranch = getDefaultBranch();
  assert.equal(realBranch.isPlaceholderData, false);

  const allowed = validateOrderPayload({
    brandName: 'KamiSushi',
    branch: realBranch,
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    deliveryMethod: 'pickup',
    paymentMethod: 'Efectivo al Recibir',
    customerName: 'Camila Soto',
    deliveryAddress: '',
    addressNotes: '',
    deliveryQuote: createPickupDeliveryQuote(realBranch),
  });
  assert.equal(allowed.valid, true);

  const placeholderBranch = { ...realBranch, isPlaceholderData: true };
  const blocked = validateOrderPayload({
    brandName: 'KamiSushi',
    branch: placeholderBranch,
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    deliveryMethod: 'pickup',
    paymentMethod: 'Efectivo al Recibir',
    customerName: 'Camila Soto',
    deliveryAddress: '',
    addressNotes: '',
    deliveryQuote: createPickupDeliveryQuote(placeholderBranch),
  });
  assert.equal(blocked.valid, false);
  assert.match(blocked.errors.placeholderBranch ?? '', /datos de ejemplo por confirmar/i);
});

test('order-message: valida campos obligatorios según modalidad', () => {
  const branch = getDefaultBranch();

  const emptyValidation = validateOrderPayload({
    brandName: 'KamiSushi',
    branch,
    branchSelectionSource: 'default',
    items: [],
    deliveryMethod: 'delivery',
    paymentMethod: 'Transferencia Bancaria',
    customerName: 'A',
    deliveryAddress: '123',
    addressNotes: '',
    deliveryQuote: { status: 'idle', distanceKm: null, cost: 0, source: 'none', message: '' },
  });

  assert.equal(emptyValidation.valid, false);
  assert.ok(emptyValidation.errors.cart);
  assert.ok(emptyValidation.errors.customerName);
  assert.ok(emptyValidation.errors.deliveryAddress);

  const pickupValidation = validateOrderPayload({
    brandName: 'KamiSushi',
    branch,
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    deliveryMethod: 'pickup',
    paymentMethod: 'Efectivo al Recibir',
    customerName: 'Camila Soto',
    deliveryAddress: '',
    addressNotes: '',
    deliveryQuote: createPickupDeliveryQuote(branch),
  });
  assert.equal(pickupValidation.valid, true);
});

test('order-message: genera mensaje ordenado con sucursal real Providencia y totales', () => {
  const branch = getBranchById('providencia')!;
  const message = buildWhatsAppOrderMessage({
    brandName: 'KamiSushi',
    branch,
    branchSelectionSource: 'geolocation',
    items: [
      { id: 'promo-20', title: '20 Piezas', price: 8000, qty: 2 },
      { id: 'kami-burger', title: 'Kami Burger', price: 8000, qty: 1 },
    ],
    deliveryMethod: 'delivery',
    paymentMethod: 'Transferencia Bancaria',
    customerName: 'Matías Rojas',
    deliveryAddress: 'Av. Providencia 1234',
    addressNotes: 'Depto 301',
    deliveryQuote: {
      status: 'quoted',
      distanceKm: 2.1,
      distanceMeters: 2100,
      cost: 1500,
      source: 'osrm',
      message: 'OK',
    },
    timestamp: new Date('2026-11-29T20:00:00Z'),
  });

  assert.match(message, /\*¡HOLA KAMISUSHI!\*/);
  assert.match(message, /Kami Sushi Providencia/);
  assert.match(message, /1\. \*2x\* 20 Piezas/);
  assert.match(message, /2\. \*1x\* Kami Burger/);
  assert.match(message, /TOTAL A PAGAR:.*25\.500/);
  assert.match(message, /Av\. Providencia 1234/);
  assert.match(message, /Depto 301/);

  assert.ok(message.includes(`*Comuna:* ${branch.commune}`));
  assert.ok(message.includes(`*Mapa:* ${branch.googleMapsUrl}`));
  assert.match(message, /\*Asignación:\* Más cercana según la ubicación del cliente/);

  const url = buildWhatsAppUrl(branch.whatsappPhone, message);
  assert.ok(url.startsWith(`https://api.whatsapp.com/send?phone=${branch.whatsappPhone}&text=`));
});

test('order-message: no permite enviar mientras se recalcula el despacho', () => {
  const result = validateOrderPayload({
    brandName: 'KamiSushi',
    branch: getDefaultBranch(),
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    deliveryMethod: 'delivery',
    paymentMethod: 'Efectivo al Recibir',
    customerName: 'Camila Soto',
    deliveryAddress: 'Av. Providencia 1234',
    addressNotes: '',
    deliveryQuote: { status: 'calculating', distanceKm: null, cost: 0, source: 'none', message: '' },
  });

  assert.equal(result.valid, false);
  assert.match(result.errors.deliveryCoverage ?? '', /calculando/i);
});

test('order-message: bloquea Transferencia Bancaria en las 8 sucursales con datos inconsistentes pero permite otros medios de pago', () => {
  const unverifiedBranches = BRANCHES.filter((b) => !b.hasVerifiedTransferDetails);
  assert.equal(unverifiedBranches.length, 8);

  for (const branch of unverifiedBranches) {
    const blockedTransfer = validateOrderPayload({
      brandName: 'KamiSushi',
      branch,
      branchSelectionSource: 'manual',
      items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
      deliveryMethod: 'pickup',
      paymentMethod: 'Transferencia Bancaria',
      customerName: 'Camila Soto',
      deliveryAddress: '',
      addressNotes: '',
      deliveryQuote: createPickupDeliveryQuote(branch),
    });

    assert.equal(blockedTransfer.valid, false, `Debió bloquear transferencia en ${branch.id}`);
    assert.match(
      blockedTransfer.errors.transferPayment ?? '',
      /pendientes de verificación/i,
      `Falta mensaje de bloqueo en ${branch.id}`,
    );

    for (const paymentMethod of [
      'Débito / Crédito',
      'Efectivo al Recibir',
      'JUNAEB / PLUXEE',
    ] as const) {
      const allowedOtherMethod = validateOrderPayload({
        brandName: 'KamiSushi',
        branch,
        branchSelectionSource: 'manual',
        items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
        deliveryMethod: 'delivery',
        paymentMethod,
        customerName: 'Camila Soto',
        deliveryAddress: 'Av. Central 1234',
        addressNotes: '',
        deliveryQuote: {
          status: 'quoted',
          distanceKm: 1.5,
          distanceMeters: 1500,
          cost: 1500,
          source: 'osrm',
          message: 'OK',
        },
      });
      assert.equal(
        allowedOtherMethod.valid,
        true,
        `Debió permitir ${paymentMethod} en ${branch.id}`,
      );
    }
  }

  // Una sucursal verificada sí permite Transferencia Bancaria
  const verifiedBranch = getBranchById('providencia')!;
  const allowedTransfer = validateOrderPayload({
    brandName: 'KamiSushi',
    branch: verifiedBranch,
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    deliveryMethod: 'pickup',
    paymentMethod: 'Transferencia Bancaria',
    customerName: 'Camila Soto',
    deliveryAddress: '',
    addressNotes: '',
    deliveryQuote: createPickupDeliveryQuote(verifiedBranch),
  });
  assert.equal(allowedTransfer.valid, true);
});

test('order-message: el banner de modo demo no contamina el mensaje de WhatsApp', () => {
  const branch = getBranchById('providencia')!;
  const msg = buildWhatsAppOrderMessage({
    brandName: 'KamiSushi',
    branch,
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    deliveryMethod: 'pickup',
    paymentMethod: 'Efectivo al Recibir',
    customerName: 'Camila Soto',
    deliveryAddress: '',
    addressNotes: '',
    deliveryQuote: createPickupDeliveryQuote(branch),
  });

  assert.equal(msg.includes(BRAND_CONFIG.demoBannerText), false);
  assert.equal(msg.includes('Prototipo comercial'), false);
});

test('order-message: incluye sección de salsas (cortesía + extras) en WhatsApp y mantiene bloqueo de transferencia', () => {
  const branch = getBranchById('providencia')!;
  const msg = buildWhatsAppOrderMessage({
    brandName: 'KamiSushi',
    branch,
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    baseSauce: 'solo_dulce',
    extraSauces: [
      { id: 'salsa-acevichada', name: 'Salsa Acevichada', price: 1200, qty: 2 },
      { id: 'trilogia-de-salsas', name: 'Trilogía de Salsas', price: 1990, qty: 1 },
    ],
    deliveryMethod: 'pickup',
    paymentMethod: 'Efectivo al Recibir',
    customerName: 'Camila Soto',
    deliveryAddress: '',
    addressNotes: '',
    deliveryQuote: createPickupDeliveryQuote(branch),
  });

  assert.match(msg, /\*--- SALSAS ---\*/);
  assert.match(msg, /Solo Salsa Dulce \(Teriyaki\) de cortesía/);
  assert.ok(msg.includes(`*2x* Salsa Acevichada -> _${formatCLP(2400)}_`));
  assert.ok(msg.includes(`*1x* Trilogía de Salsas -> _${formatCLP(1990)}_`));
  assert.ok(msg.includes(`*Productos:* ${formatCLP(8000)}`));
  assert.ok(msg.includes(`*Salsas extra:* ${formatCLP(4390)}`));
  assert.ok(msg.includes(`*Subtotal:* ${formatCLP(12390)}`));
  assert.ok(msg.includes(`*TOTAL A PAGAR:* *${formatCLP(12390)}*`));

  // Bloqueo de transferencia en sucursales inconsistentes sigue vigente aun con salsas
  const unverified = getBranchById('valdivia')!;
  const blocked = validateOrderPayload({
    brandName: 'KamiSushi',
    branch: unverified,
    branchSelectionSource: 'manual',
    items: [{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }],
    baseSauce: 'solo_soya',
    extraSauces: [{ id: 'salsa-soya', name: 'Salsa Soya', price: 600, qty: 1 }],
    deliveryMethod: 'pickup',
    paymentMethod: 'Transferencia Bancaria',
    customerName: 'Camila Soto',
    deliveryAddress: '',
    addressNotes: '',
    deliveryQuote: createPickupDeliveryQuote(unverified),
  });
  assert.equal(blocked.valid, false);
  assert.ok(blocked.errors.transferPayment);
});
