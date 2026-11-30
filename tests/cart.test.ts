import assert from 'node:assert/strict';
import test from 'node:test';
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
