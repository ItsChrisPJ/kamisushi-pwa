import assert from 'node:assert/strict';
import test from 'node:test';
import { BRAND_CONFIG } from '../src/config/brand.ts';
import { BRANCHES, getBranchById, getDefaultBranch } from '../src/config/branches.ts';
import { GeolocationServiceError } from '../src/services/geolocation.ts';
import { AppStore } from '../src/state/app-store.ts';
import { createBranchDetector } from '../src/state/branch-detection.ts';
import type { StorageLike } from '../src/state/cart-store.ts';
import type { UserPosition } from '../src/types/domain.ts';

// Coordenadas junto a Kami Sushi Providencia (Diagonal Rancagua 918)
const NEAR_PROVIDENCIA: UserPosition = { lat: -33.4394, lng: -70.6209, accuracyMeters: 30 };

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

function createDeferredPosition() {
  let resolve!: (position: UserPosition) => void;
  const promise = new Promise<UserPosition>((res) => {
    resolve = res;
  });
  return { requestPosition: () => promise, resolve };
}

test('detection: selecciona la más cercana de las 96 sucursales y actualiza su WhatsApp', async () => {
  const store = new AppStore(createMemoryStorage());
  const detector = createBranchDetector(store, { requestPosition: async () => NEAR_PROVIDENCIA });

  const outcome = await detector.detect('user');

  assert.equal(outcome.kind, 'selected');
  assert.equal(store.getSelectedBranch().id, 'providencia');
  assert.equal(store.getSelectedBranch().whatsappPhone, getBranchById('providencia')!.whatsappPhone);
  assert.equal(store.getState().branchSelectionSource, 'geolocation');
  assert.equal(store.getState().geolocationState, 'located');
  assert.equal(store.getState().branchDistances.length, BRANCHES.length);
});

test('detection: una elección manual hecha mientras el GPS busca no se pisa', async () => {
  const store = new AppStore(createMemoryStorage());
  const gps = createDeferredPosition();
  const detector = createBranchDetector(store, { requestPosition: gps.requestPosition });

  const pending = detector.detect('user');
  store.selectBranch('quilicura', 'manual');
  gps.resolve(NEAR_PROVIDENCIA);
  const outcome = await pending;

  assert.equal(outcome.kind, 'kept');
  assert.equal(store.getSelectedBranch().id, 'quilicura');
  assert.equal(store.getState().branchSelectionSource, 'manual');
  assert.match(store.getState().geolocationMessage, /Providencia/);
});

test('detection: la detección automática respeta una elección manual guardada', async () => {
  const storage = createMemoryStorage();
  new AppStore(storage).selectBranch('huechuraba', 'manual');

  const reloaded = new AppStore(storage);
  assert.equal(reloaded.getState().branchSelectionSource, 'manual');

  const detector = createBranchDetector(reloaded, { requestPosition: async () => NEAR_PROVIDENCIA });
  const outcome = await detector.detect('auto');

  assert.equal(outcome.kind, 'kept');
  assert.equal(reloaded.getSelectedBranch().id, 'huechuraba');
});

test('detection: pedir detección explícitamente reemplaza una elección manual previa', async () => {
  const store = new AppStore(createMemoryStorage());
  store.selectBranch('huechuraba', 'manual');
  const detector = createBranchDetector(store, { requestPosition: async () => NEAR_PROVIDENCIA });

  await detector.detect('user');

  assert.equal(store.getSelectedBranch().id, 'providencia');
  assert.equal(store.getState().branchSelectionSource, 'geolocation');
});

test('detection: la automática no cambia de local mientras el cliente está en el carrito', async () => {
  const store = new AppStore(createMemoryStorage());
  const detector = createBranchDetector(store, {
    requestPosition: async () => NEAR_PROVIDENCIA,
    isSelectionLocked: () => true,
  });

  const outcome = await detector.detect('auto');

  assert.equal(outcome.kind, 'kept');
  assert.equal(store.getSelectedBranch().id, getDefaultBranch().id);
});

test('detection: permiso denegado conserva la sucursal y expone el mensaje', async () => {
  const store = new AppStore(createMemoryStorage());
  const detector = createBranchDetector(store, {
    requestPosition: async () => {
      throw new GeolocationServiceError('PERMISSION_DENIED', 'Permiso de ubicación denegado.');
    },
  });

  const outcome = await detector.detect('user');

  assert.equal(outcome.kind, 'failed');
  assert.equal(store.getSelectedBranch().id, getDefaultBranch().id);
  assert.equal(store.getState().geolocationState, 'error');
  assert.match(store.getState().geolocationMessage, /denegado/);
});

test('detection: una segunda solicitud simultánea se descarta', async () => {
  const store = new AppStore(createMemoryStorage());
  const gps = createDeferredPosition();
  const detector = createBranchDetector(store, { requestPosition: gps.requestPosition });

  const first = detector.detect('user');
  const second = await detector.detect('user');
  gps.resolve(NEAR_PROVIDENCIA);

  assert.equal(second.kind, 'busy');
  assert.equal((await first).kind, 'selected');
});

test('detection: avisa cuando el usuario está fuera del radio de reparto en todo Chile', async () => {
  const store = new AppStore(createMemoryStorage());
  // Antofagasta (-23.6509, -70.3975): lejos de la sucursal más al norte (La Serena)
  const detector = createBranchDetector(store, {
    requestPosition: async () => ({ lat: -23.6509, lng: -70.3975, accuracyMeters: 30 }),
  });

  const outcome = await detector.detect('user');

  assert.equal(outcome.kind, 'selected');
  assert.match(store.getState().geolocationMessage, /fuera del radio de reparto/);
});

test('detection: pide confirmar cuando la imprecisión del GPS no permite distinguir locales', async () => {
  const store = new AppStore(createMemoryStorage());
  const detector = createBranchDetector(store, {
    requestPosition: async () => ({ ...NEAR_PROVIDENCIA, accuracyMeters: 20000 }),
  });

  await detector.detect('user');

  assert.match(store.getState().geolocationMessage, /poco precisa/);
});

test('app-store: cambiar de sucursal invalida la cotización de la sucursal anterior', () => {
  const store = new AppStore(createMemoryStorage());
  store.setSelectedAddress('Av. Providencia 1234', { lat: -33.43, lng: -70.61 });
  store.setDeliveryQuote({ status: 'quoted', distanceKm: 6, cost: 3500, source: 'osrm', message: 'x' });

  store.selectBranch('providencia', 'manual');

  assert.equal(store.getState().deliveryQuote.status, 'idle');
  assert.equal(store.getState().deliveryQuote.cost, 0);
});

test('app-store: volver de retiro a despacho no reutiliza la cotización de retiro', () => {
  const store = new AppStore(createMemoryStorage());
  store.setSelectedAddress('Av. Providencia 1234', { lat: -33.43, lng: -70.61 });
  store.setDeliveryMethod('pickup');
  store.setDeliveryMethod('delivery');

  assert.equal(store.getState().deliveryQuote.source, 'none');
});

test('app-store: elegir manualmente limpia el aviso de la detección anterior', async () => {
  const store = new AppStore(createMemoryStorage());
  await createBranchDetector(store, { requestPosition: async () => NEAR_PROVIDENCIA }).detect('user');

  store.selectBranch('quilicura', 'manual');

  assert.equal(store.getState().geolocationMessage, '');
  assert.equal(store.getState().geolocationState, 'idle');
});

test('app-store: una sucursal guardada que ya no existe no conserva la marca manual', () => {
  const store = new AppStore(
    createMemoryStorage({
      [BRAND_CONFIG.storageKeys.selectedBranch]: 'local-cerrado',
      [BRAND_CONFIG.storageKeys.branchSource]: 'manual',
    }),
  );

  assert.equal(store.getSelectedBranch().id, getDefaultBranch().id);
  assert.equal(store.getState().branchSelectionSource, 'default');
});

test('detection: limpia de inmediato un error previo al iniciar nueva búsqueda y luego marca located', async () => {
  const store = new AppStore(createMemoryStorage());
  store.setGeolocationError('La búsqueda de ubicación tardó demasiado. Elige tu sucursal manualmente.');

  const gps = createDeferredPosition();
  const detector = createBranchDetector(store, { requestPosition: gps.requestPosition });

  const pending = detector.detect('user');
  assert.equal(store.getState().geolocationState, 'locating');
  assert.doesNotMatch(store.getState().geolocationMessage, /tardó demasiado/i);

  gps.resolve(NEAR_PROVIDENCIA);
  const outcome = await pending;

  assert.equal(outcome.kind, 'selected');
  assert.equal(store.getState().geolocationState, 'located');
  assert.match(store.getState().geolocationMessage, /Providencia/);
});

test('detection: un timeout en detección automática no deja banner rojo de error visible', async () => {
  const store = new AppStore(createMemoryStorage());
  const detector = createBranchDetector(store, {
    requestPosition: async () => {
      throw new GeolocationServiceError('TIMEOUT', 'La búsqueda de ubicación tardó demasiado.');
    },
  });

  const outcome = await detector.detect('auto');

  assert.equal(outcome.kind, 'failed');
  assert.equal(store.getState().geolocationState, 'idle');
  assert.equal(store.getState().geolocationMessage, '');
});
