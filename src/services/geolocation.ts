import type { GeolocationErrorCode, GeolocationFailure, UserPosition } from '../types/domain.ts';

export const DEFAULT_GEO_PRIMARY_TIMEOUT_MS = 12000;
export const DEFAULT_GEO_FALLBACK_TIMEOUT_MS = 15000;

/**
 * Tope total de espera (incluyendo fallback entre etapas). El `timeout` nativo no corre
 * mientras el aviso de permiso está abierto y algunos navegadores no llaman ningún callback.
 */
const WATCHDOG_TIMEOUT_MS = 30000;
const TIMEOUT_MESSAGE =
  'La búsqueda de ubicación tardó demasiado. Elige tu sucursal manualmente.';

export type GeolocationPermission = 'granted' | 'denied' | 'prompt' | 'unknown';

export class GeolocationServiceError extends Error {
  readonly code: GeolocationErrorCode;

  constructor(code: GeolocationErrorCode, message: string) {
    super(message);
    this.name = 'GeolocationServiceError';
    this.code = code;
  }
}

function isLocalhostHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

export function mapGeolocationError(error: unknown): GeolocationFailure {
  if (error instanceof GeolocationServiceError) {
    return { code: error.code, message: error.message };
  }

  if (typeof error === 'object' && error !== null && 'code' in error) {
    const codeNum = Number((error as { code: unknown }).code);
    if (codeNum === 1) {
      return {
        code: 'PERMISSION_DENIED',
        message:
          'Permiso de ubicación denegado. Elige tu sucursal manualmente en el selector.',
      };
    }
    if (codeNum === 2) {
      return {
        code: 'POSITION_UNAVAILABLE',
        message:
          'No pudimos obtener señal GPS en este momento. Selecciona tu sucursal manualmente.',
      };
    }
    if (codeNum === 3) {
      return { code: 'TIMEOUT', message: TIMEOUT_MESSAGE };
    }
  }

  return {
    code: 'UNKNOWN',
    message:
      'Ocurrió un error al consultar tu ubicación. Selecciona tu sucursal manualmente.',
  };
}

function isValidLatLng(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

/**
 * Consulta el estado del permiso sin disparar el aviso del navegador.
 * Devuelve 'unknown' donde la Permissions API no existe o no admite geolocalización.
 */
export async function queryGeolocationPermission(): Promise<GeolocationPermission> {
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state;
  } catch {
    return 'unknown';
  }
}

function assertBrowserGeolocationSupported(): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    throw new GeolocationServiceError(
      'UNSUPPORTED',
      'La geolocalización solo está disponible en el navegador.',
    );
  }

  const hostname = window.location?.hostname ?? '';
  if (!window.isSecureContext && !isLocalhostHost(hostname)) {
    throw new GeolocationServiceError(
      'INSECURE_CONTEXT',
      'La ubicación requiere conexión segura (HTTPS). Selecciona tu sucursal manualmente.',
    );
  }

  if (!('geolocation' in navigator) || typeof navigator.geolocation.getCurrentPosition !== 'function') {
    throw new GeolocationServiceError(
      'UNSUPPORTED',
      'Tu navegador no soporta geolocalización. Elige tu sucursal manualmente.',
    );
  }
}

function getSingleBrowserPosition(
  options: PositionOptions,
  watchdogMs: number,
): Promise<UserPosition> {
  return new Promise((resolve, reject) => {
    let settled = false;

    const finishResolve = (position: UserPosition) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      resolve(position);
    };

    const finishReject = (error: GeolocationServiceError) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      reject(error);
    };

    const watchdog = setTimeout(() => {
      finishReject(new GeolocationServiceError('TIMEOUT', TIMEOUT_MESSAGE));
    }, watchdogMs);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        if (!isValidLatLng(latitude, longitude)) {
          finishReject(
            new GeolocationServiceError(
              'POSITION_UNAVAILABLE',
              'Coordenadas inválidas recibidas del dispositivo.',
            ),
          );
          return;
        }
        finishResolve({
          lat: latitude,
          lng: longitude,
          accuracyMeters: Number.isFinite(accuracy) ? accuracy : null,
        });
      },
      (geoError) => {
        const mapped = mapGeolocationError(geoError);
        finishReject(new GeolocationServiceError(mapped.code, mapped.message));
      },
      options,
    );
  });
}

function buildPositionAttempts(options?: PositionOptions): PositionOptions[] {
  if (!options) {
    return [
      {
        enableHighAccuracy: false,
        timeout: DEFAULT_GEO_PRIMARY_TIMEOUT_MS,
        maximumAge: 60000,
      },
      {
        enableHighAccuracy: false,
        timeout: DEFAULT_GEO_FALLBACK_TIMEOUT_MS,
        maximumAge: 300000,
      },
    ];
  }

  if (options.enableHighAccuracy === true) {
    return [
      options,
      {
        ...options,
        enableHighAccuracy: false,
        timeout: Math.max(
          options.timeout ?? DEFAULT_GEO_FALLBACK_TIMEOUT_MS,
          DEFAULT_GEO_FALLBACK_TIMEOUT_MS,
        ),
        maximumAge: Math.max(options.maximumAge ?? 0, 120000),
      },
    ];
  }

  return [options];
}

/**
 * Solicita la posición actual del navegador con validaciones previas de contexto seguro
 * y estrategia tolerante en dos etapas para redes móviles/interiores.
 */
export async function requestBrowserPosition(
  options?: PositionOptions,
  watchdogMs: number = WATCHDOG_TIMEOUT_MS,
): Promise<UserPosition> {
  assertBrowserGeolocationSupported();

  const attempts = buildPositionAttempts(options);
  const deadline = Date.now() + watchdogMs;

  for (let index = 0; index < attempts.length; index += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw new GeolocationServiceError('TIMEOUT', TIMEOUT_MESSAGE);
    }

    const attempt = attempts[index];
    if (!attempt) break;
    const effectiveTimeout = Math.min(attempt.timeout ?? remainingMs, remainingMs);

    try {
      return await getSingleBrowserPosition(
        { ...attempt, timeout: effectiveTimeout },
        remainingMs,
      );
    } catch (err) {
      const mapped = mapGeolocationError(err);
      const isRetryable = mapped.code === 'TIMEOUT' || mapped.code === 'POSITION_UNAVAILABLE';
      const hasNextAttempt = index < attempts.length - 1;
      if (!isRetryable || !hasNextAttempt || deadline - Date.now() <= 0) {
        throw err;
      }
    }
  }

  throw new GeolocationServiceError('TIMEOUT', TIMEOUT_MESSAGE);
}
