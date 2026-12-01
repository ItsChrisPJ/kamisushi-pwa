import assert from 'node:assert/strict';
import test from 'node:test';
import { getDefaultBranch } from '../src/config/branches.ts';
import { computeDeliveryQuoteByMeters } from '../src/services/delivery.ts';
import { CartStore, type StorageLike } from '../src/state/cart-store.ts';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

test('cart: agrega, acumula, actualiza cantidades, agrega personalizados y elimina', () => {
  const storage = createMemoryStorage();
  const cart = new CartStore(storage, 'test-cart');

  cart.addItem({ id: 'promo-20', title: '20 Piezas', price: 8000 });
  cart.addItem({ id: 'promo-20', title: '20 Piezas', price: 8000 });
  cart.addCustomItem('[PERSONALIZADO] Roll Ideal', 5800);

  assert.equal(cart.getItems().length, 2);
  assert.equal(cart.getSummary().totalQty, 3);
  assert.equal(cart.getSummary().subtotal, 21800);

  cart.updateQuantity('promo-20', -1);
  assert.equal(cart.getSummary().totalQty, 2);
  assert.equal(cart.getSummary().subtotal, 13800);

  cart.updateQuantity('promo-20', -1);
  assert.equal(cart.getItems().length, 1);

  cart.clear();
  assert.equal(cart.getItems().length, 0);
});

test('cart: se recupera limpiamente ante JSON corrupto o items inválidos en storage', () => {
  const brokenStorage = createMemoryStorage({ 'test-cart': '{invalid json' });
  const cart1 = new CartStore(brokenStorage, 'test-cart');
  assert.equal(cart1.getItems().length, 0);

  const partialStorage = createMemoryStorage({
    'test-cart': JSON.stringify([
      { id: 'ok', title: 'Roll Válido', price: 5000, qty: 2 },
      { id: 'bad', title: 'Precio negativo', price: -100, qty: 1 },
      { id: 'bad2', title: 'Qty cero', price: 5000, qty: 0 },
    ]),
  });
  const cart2 = new CartStore(partialStorage, 'test-cart');
  assert.equal(cart2.getItems().length, 1);
  assert.equal(cart2.getSummary().subtotal, 10000);
});

test('cart: selecciona salsa base de cortesía, suma/resta salsas extra y aplica envío gratis con subtotal combinado', () => {
  const storage = createMemoryStorage();
  const cart = new CartStore(storage, 'test-cart-sauces');
  const branch = getDefaultBranch();

  assert.equal(cart.getBaseSauce(), 'soya_y_dulce');
  cart.setBaseSauce('solo_dulce');
  assert.equal(cart.getBaseSauce(), 'solo_dulce');

  cart.addItem({ id: 'promo-50', title: '50 Piezas', price: 22000 });
  cart.updateExtraSauceQuantity('salsa-acevichada', 2); // +2400
  cart.updateExtraSauceQuantity('trilogia-de-salsas', 1); // +1990 => subtotal 26390 >= 25000

  const summary = cart.getSummary(
    computeDeliveryQuoteByMeters(2000, branch, cart.getSummary().subtotal, 'osrm'),
  );
  assert.equal(summary.saucesQty, 3);
  assert.equal(summary.saucesSubtotal, 4390);
  assert.equal(summary.subtotal, 26390);
  assert.equal(summary.deliveryCost, 0);
  assert.equal(summary.total, 26390);

  cart.updateExtraSauceQuantity('salsa-acevichada', -2);
  assert.equal(cart.getExtraSauceQty('salsa-acevichada'), 0);
  assert.equal(cart.getSummary().saucesQty, 1);
  assert.equal(cart.getSummary().saucesSubtotal, 1990);
});

test('cart: persiste salsas en formato v2 y mantiene retrocompatibilidad con v1', () => {
  const storage = createMemoryStorage();
  const cart = new CartStore(storage, 'test-cart-v2');
  cart.addItem({ id: 'promo-20', title: '20 Piezas', price: 8000 });
  cart.setBaseSauce('solo_soya');
  cart.updateExtraSauceQuantity('salsa-soya', 2);

  const rehydrated = new CartStore(storage, 'test-cart-v2');
  assert.equal(rehydrated.getBaseSauce(), 'solo_soya');
  assert.equal(rehydrated.getExtraSauceQty('salsa-soya'), 2);
  assert.equal(rehydrated.getSummary().subtotal, 9200);

  // Carrito v1 guardado como arreglo plano
  const legacyStorage = createMemoryStorage({
    'test-cart-legacy': JSON.stringify([{ id: 'promo-20', title: '20 Piezas', price: 8000, qty: 1 }]),
  });
  const legacyCart = new CartStore(legacyStorage, 'test-cart-legacy');
  assert.equal(legacyCart.getItems().length, 1);
  assert.equal(legacyCart.getBaseSauce(), 'soya_y_dulce');
  assert.equal(legacyCart.getExtraSauces().length, 0);
  assert.equal(legacyCart.getSummary().subtotal, 8000);
});
