import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_GEO_FALLBACK_TIMEOUT_MS,
  DEFAULT_GEO_PRIMARY_TIMEOUT_MS,
  GeolocationServiceError,
  queryGeolocationPermission,
  requestBrowserPosition,
} from '../src/services/geolocation.ts';

type GetPosition = Geolocation['getCurrentPosition'];

async function withBrowser(navigatorStub: object, run: () => Promise<void>): Promise<void> {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { isSecureContext: true, location: { hostname: 'www.kamisushi.cl' } },
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: navigatorStub });

  try {
    await run();
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (previousNavigator) Object.defineProperty(globalThis, 'navigator', previousNavigator);
  }
}

function geolocationReturning(latitude: number, longitude: number, accuracy: number) {
  const getCurrentPosition: GetPosition = (success) => {
    success({ coords: { latitude, longitude, accuracy } } as GeolocationPosition);
  };
  return { geolocation: { getCurrentPosition } };
}

const hasCode = (code: string) => (error: unknown) =>
  error instanceof GeolocationServiceError && error.code === code;

test('geolocation: entrega coordenadas válidas con su precisión', async () => {
  await withBrowser(geolocationReturning(-33.43, -70.61, 42), async () => {
    assert.deepEqual(await requestBrowserPosition(), {
      lat: -33.43,
      lng: -70.61,
      accuracyMeters: 42,
    });
  });
});

test('geolocation: rechaza coordenadas fuera de rango', async () => {
  await withBrowser(geolocationReturning(123, -70.61, 10), async () => {
    await assert.rejects(requestBrowserPosition(), hasCode('POSITION_UNAVAILABLE'));
  });
});

test('geolocation: no queda colgada si el navegador nunca responde', async () => {
  const silent = { geolocation: { getCurrentPosition: (() => {}) as GetPosition } };
  await withBrowser(silent, async () => {
    await assert.rejects(requestBrowserPosition(undefined, 20), hasCode('TIMEOUT'));
  });
});

test('geolocation: sin soporte rechaza con código claro', async () => {
  await withBrowser({}, async () => {
    await assert.rejects(requestBrowserPosition(), hasCode('UNSUPPORTED'));
  });
});

test('geolocation: consulta el permiso sin disparar el aviso del navegador', async () => {
  await withBrowser({ permissions: { query: async () => ({ state: 'granted' }) } }, async () => {
    assert.equal(await queryGeolocationPermission(), 'granted');
  });
  await withBrowser({}, async () => {
    assert.equal(await queryGeolocationPermission(), 'unknown');
  });
  await withBrowser(
    {
      permissions: {
        query: async () => {
          throw new TypeError('no soportado');
        },
      },
    },
    async () => {
      assert.equal(await queryGeolocationPermission(), 'unknown');
    },
  );
});

test('geolocation: usa timeout móvil >= 12s y reintenta en etapa 2 tras TIMEOUT inicial', async () => {
  const seenOptions: PositionOptions[] = [];
  const getCurrentPosition: GetPosition = (_success, error, opts) => {
    seenOptions.push(opts ?? {});
    if (seenOptions.length === 1) {
      error?.({ code: 3 } as GeolocationPositionError);
      return;
    }
    _success({ coords: { latitude: -33.44, longitude: -70.62, accuracy: 85 } } as GeolocationPosition);
  };

  await withBrowser({ geolocation: { getCurrentPosition } }, async () => {
    const pos = await requestBrowserPosition();
    assert.deepEqual(pos, { lat: -33.44, lng: -70.62, accuracyMeters: 85 });
  });

  assert.equal(seenOptions.length, 2);
  assert.equal(seenOptions[0]?.enableHighAccuracy, false);
  assert.ok((seenOptions[0]?.timeout ?? 0) >= 12000);
  assert.equal(seenOptions[0]?.timeout, DEFAULT_GEO_PRIMARY_TIMEOUT_MS);
  assert.equal(seenOptions[1]?.enableHighAccuracy, false);
  assert.equal(seenOptions[1]?.timeout, DEFAULT_GEO_FALLBACK_TIMEOUT_MS);
});

test('geolocation: hace fallback de precisión alta a precisión estándar si alta precisión da timeout', async () => {
  const seenOptions: PositionOptions[] = [];
  const getCurrentPosition: GetPosition = (success, error, opts) => {
    seenOptions.push(opts ?? {});
    if (seenOptions.length === 1) {
      error?.({ code: 3 } as GeolocationPositionError);
      return;
    }
    success({ coords: { latitude: -33.45, longitude: -70.66, accuracy: 120 } } as GeolocationPosition);
  };

  await withBrowser({ geolocation: { getCurrentPosition } }, async () => {
    const pos = await requestBrowserPosition({ enableHighAccuracy: true, timeout: 5000 });
    assert.deepEqual(pos, { lat: -33.45, lng: -70.66, accuracyMeters: 120 });
  });

  assert.equal(seenOptions.length, 2);
  assert.equal(seenOptions[0]?.enableHighAccuracy, true);
  assert.equal(seenOptions[1]?.enableHighAccuracy, false);
  assert.ok((seenOptions[1]?.timeout ?? 0) >= DEFAULT_GEO_FALLBACK_TIMEOUT_MS);
});

test('geolocation: no reintenta ante PERMISSION_DENIED', async () => {
  let calls = 0;
  const getCurrentPosition: GetPosition = (_success, error) => {
    calls += 1;
    error?.({ code: 1 } as GeolocationPositionError);
  };

  await withBrowser({ geolocation: { getCurrentPosition } }, async () => {
    await assert.rejects(requestBrowserPosition(), hasCode('PERMISSION_DENIED'));
  });

  assert.equal(calls, 1);
});
