import assert from 'node:assert/strict';
import test from 'node:test';
import {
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
