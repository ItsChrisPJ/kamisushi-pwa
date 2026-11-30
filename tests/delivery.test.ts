import assert from 'node:assert/strict';
import test from 'node:test';
import { getDefaultBranch } from '../src/config/branches.ts';
import {
  computeDeliveryQuoteByMeters,
  quoteDeliveryForAddress,
  recalculateDeliveryQuoteForSubtotal,
} from '../src/services/delivery.ts';

test('delivery: calcula tramos de tarifa correctamente y aplica envío gratis sobre el umbral', () => {
  const branch = getDefaultBranch();

  const near = computeDeliveryQuoteByMeters(650, branch, 12000, 'osrm');
  assert.equal(near.status, 'quoted');
  assert.equal(near.cost, 1000);

  const mid = computeDeliveryQuoteByMeters(3200, branch, 15000, 'osrm');
  assert.equal(mid.status, 'quoted');
  assert.equal(mid.cost, 2000);

  const freeByThreshold = computeDeliveryQuoteByMeters(3200, branch, branch.freeShippingThreshold, 'osrm');
  assert.equal(freeByThreshold.status, 'quoted');
  assert.equal(freeByThreshold.cost, 0);
  assert.equal(freeByThreshold.isFreeByThreshold, true);
});

test('delivery: marca out_of_range cuando supera maxDistanceKm', () => {
  const branch = getDefaultBranch();
  const far = computeDeliveryQuoteByMeters(14000, branch, 18000, 'osrm');
  assert.equal(far.status, 'out_of_range');
  assert.equal(far.cost, 0);
});

test('delivery: usa fallback Haversine cuando OSRM falla o devuelve error HTTP', async () => {
  const branch = getDefaultBranch();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async () => new Response('Service Unavailable', { status: 503 })) as typeof fetch;

  try {
    const destNearBranch = {
      lat: branch.coords.lat + 0.01,
      lng: branch.coords.lng + 0.01,
    };
    const quote = await quoteDeliveryForAddress(destNearBranch, branch, 10000);
    assert.equal(quote.source, 'haversine');
    assert.equal(quote.status, 'fallback');
    assert.ok(quote.cost > 0);
    assert.match(quote.message, /estimada/i);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('delivery: recotizar al cambiar subtotal preserva metros exactos en el borde de un tramo', () => {
  const branch = getDefaultBranch();

  // 840 m -> distanceKm: 0.8, pero pertenece al tramo >800m ($1.500), no al de <=800m ($1.000).
  const borderQuote = computeDeliveryQuoteByMeters(840, branch, 12000, 'osrm');
  assert.equal(borderQuote.distanceKm, 0.8);
  assert.equal(borderQuote.distanceMeters, 840);
  assert.equal(borderQuote.cost, 1500);

  // Al subir sobre el umbral de envío gratis ($25.000) pasa a $0 preservando 840 m.
  const freeQuote = recalculateDeliveryQuoteForSubtotal(
    borderQuote,
    branch,
    branch.freeShippingThreshold,
  );
  assert.equal(freeQuote.cost, 0);
  assert.equal(freeQuote.isFreeByThreshold, true);
  assert.equal(freeQuote.distanceMeters, 840);

  // Al volver a bajar el subtotal recupera $1.500 (no $1.000 por el redondeo a 0.8 km).
  const revertedQuote = recalculateDeliveryQuoteForSubtotal(freeQuote, branch, 12000);
  assert.equal(revertedQuote.cost, 1500);
  assert.equal(revertedQuote.distanceMeters, 840);

  // 9540 m -> distanceKm: 9.5, sigue out_of_range aunque cambie el subtotal.
  const outQuote = computeDeliveryQuoteByMeters(9540, branch, 12000, 'osrm');
  assert.equal(outQuote.status, 'out_of_range');
  assert.equal(outQuote.distanceKm, 9.5);
  const outAfterSubtotal = recalculateDeliveryQuoteForSubtotal(
    outQuote,
    branch,
    branch.freeShippingThreshold + 5000,
  );
  assert.equal(outAfterSubtotal.status, 'out_of_range');
});

test('delivery: evalúa el subtotal vigente si cambian cantidades mientras el cálculo está en vuelo', async () => {
  const branch = getDefaultBranch();
  const originalFetch = globalThis.fetch;
  let subtotalEnVivo = 18000;
  let resolveFetch!: (value: Response) => void;

  globalThis.fetch = (() =>
    new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    })) as typeof fetch;

  try {
    const dest = { lat: branch.coords.lat + 0.01, lng: branch.coords.lng + 0.01 };
    const quotePromise = quoteDeliveryForAddress(dest, branch, () => subtotalEnVivo);

    // El cliente sube las cantidades mientras OSRM aún responde.
    subtotalEnVivo = branch.freeShippingThreshold + 3000;

    resolveFetch(
      new Response(JSON.stringify({ code: 'Ok', routes: [{ distance: 2540 }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const quote = await quotePromise;
    assert.equal(quote.status, 'quoted');
    assert.equal(quote.distanceMeters, 2540);
    assert.equal(quote.cost, 0);
    assert.equal(quote.isFreeByThreshold, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
