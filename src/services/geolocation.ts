import type { GeolocationErrorCode, GeolocationFailure, UserPosition } from '../types/domain.ts';

/**
 * Tope total de espera. El `timeout` nativo no corre mientras el aviso de permiso está abierto y
 * algunos navegadores no llaman ningún callback si el usuario lo descarta.
 */
const WATCHDOG_TIMEOUT_MS = 20000;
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

/**
 * Solicita la posición actual del navegador con validaciones previas de contexto seguro
 * y fallback claro cuando no existe permiso o soporte.
 */
export function requestBrowserPosition(
  options: PositionOptions = {
    enableHighAccuracy: false,
    timeout: 8000,
    maximumAge: 60000,
  },
  watchdogMs: number = WATCHDOG_TIMEOUT_MS,
): Promise<UserPosition> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      reject(
        new GeolocationServiceError(
          'UNSUPPORTED',
          'La geolocalización solo está disponible en el navegador.',
        ),
      );
      return;
    }

    const hostname = window.location?.hostname ?? '';
    if (!window.isSecureContext && !isLocalhostHost(hostname)) {
      reject(
        new GeolocationServiceError(
          'INSECURE_CONTEXT',
          'La ubicación requiere conexión segura (HTTPS). Selecciona tu sucursal manualmente.',
        ),
      );
      return;
    }

    if (!('geolocation' in navigator) || typeof navigator.geolocation.getCurrentPosition !== 'function') {
      reject(
        new GeolocationServiceError(
          'UNSUPPORTED',
          'Tu navegador no soporta geolocalización. Elige tu sucursal manualmente.',
        ),
      );
      return;
    }

    const watchdog = setTimeout(() => {
      reject(new GeolocationServiceError('TIMEOUT', TIMEOUT_MESSAGE));
    }, watchdogMs);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        clearTimeout(watchdog);
        const { latitude, longitude, accuracy } = position.coords;
        if (!isValidLatLng(latitude, longitude)) {
          reject(
            new GeolocationServiceError(
              'POSITION_UNAVAILABLE',
              'Coordenadas inválidas recibidas del dispositivo.',
            ),
          );
          return;
        }
        resolve({
          lat: latitude,
          lng: longitude,
          accuracyMeters: Number.isFinite(accuracy) ? accuracy : null,
        });
      },
      (geoError) => {
        clearTimeout(watchdog);
        const mapped = mapGeolocationError(geoError);
        reject(new GeolocationServiceError(mapped.code, mapped.message));
      },
      options,
    );
  });
}
