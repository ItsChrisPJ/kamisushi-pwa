import type {
  AddressSuggestion,
  BranchConfig,
  Coordinates,
  DeliveryQuote,
  DeliveryQuoteSource,
} from '../types/domain.ts';
import { formatCLP } from '../utils/format.ts';
import { calculateHaversineDistanceKm } from './branch-locator.ts';

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const OSRM_ROUTE_ENDPOINT = 'https://router.project-osrm.org/route/v1/driving';
const NETWORK_TIMEOUT_MS = 5500;
/** Factor conservador de desvío urbano sobre distancia geodésica para fallback sin OSRM. */
const URBAN_ROUTE_FACTOR = 1.3;

export function createIdleDeliveryQuote(): DeliveryQuote {
  return {
    status: 'idle',
    distanceKm: null,
    distanceMeters: null,
    cost: 0,
    source: 'none',
    message: 'Ingresa y selecciona tu dirección para calcular el despacho.',
  };
}

export function createPickupDeliveryQuote(branch: BranchConfig): DeliveryQuote {
  return {
    status: 'quoted',
    distanceKm: 0,
    distanceMeters: 0,
    cost: 0,
    source: 'pickup',
    message: `Retiro sin costo en ${branch.shortName} (${branch.address}).`,
  };
}

/**
 * Calcula tarifa de despacho según los tramos de distancia configurados para la sucursal.
 */
export function computeDeliveryQuoteByMeters(
  distanceMeters: number,
  branch: BranchConfig,
  subtotal: number,
  source: Exclude<DeliveryQuoteSource, 'pickup' | 'none'>,
): DeliveryQuote {
  const safeMeters = Math.max(0, distanceMeters);
  const distanceKm = Number((safeMeters / 1000).toFixed(1));
  const maxMeters = branch.maxDistanceKm * 1000;

  if (safeMeters > maxMeters) {
    return {
      status: 'out_of_range',
      distanceKm,
      distanceMeters: safeMeters,
      cost: 0,
      source,
      message: `Ubicación fuera de zona de reparto de ${branch.shortName} (máx. ${branch.maxDistanceKm} km). Distancia estimada: ${distanceKm} km.`,
    };
  }

  const matchedTier = branch.deliveryTiers.find((tier) => safeMeters <= tier.maxMeters);
  if (!matchedTier) {
    return {
      status: 'out_of_range',
      distanceKm,
      distanceMeters: safeMeters,
      cost: 0,
      source,
      message: `Sin tarifa configurada para ${distanceKm} km en ${branch.shortName}.`,
    };
  }

  const isFreeByThreshold =
    branch.freeShippingThreshold > 0 && subtotal >= branch.freeShippingThreshold;
  const finalCost = isFreeByThreshold ? 0 : matchedTier.cost;
  const estimateNote = source === 'haversine' ? ' (tarifa estimada por distancia directa)' : '';

  if (isFreeByThreshold) {
    return {
      status: source === 'haversine' ? 'fallback' : 'quoted',
      distanceKm,
      distanceMeters: safeMeters,
      cost: 0,
      source,
      isFreeByThreshold: true,
      message: `Distancia desde ${branch.shortName}: ${distanceKm} km · ¡Envío GRATIS por compras desde ${formatCLP(branch.freeShippingThreshold)}!${estimateNote}`,
    };
  }

  return {
    status: source === 'haversine' ? 'fallback' : 'quoted',
    distanceKm,
    distanceMeters: safeMeters,
    cost: finalCost,
    source,
    isFreeByThreshold: false,
    message: `Distancia desde ${branch.shortName}: ${distanceKm} km · Despacho: ${formatCLP(finalCost)}${estimateNote}`,
  };
}

/**
 * Recalcula una cotización existente cuando cambia el subtotal, preservando la
 * distancia exacta en metros para evitar saltos en el borde de un tramo.
 */
export function recalculateDeliveryQuoteForSubtotal(
  quote: DeliveryQuote,
  branch: BranchConfig,
  subtotal: number,
): DeliveryQuote {
  if (quote.source !== 'osrm' && quote.source !== 'haversine') {
    return quote;
  }

  const exactMeters =
    typeof quote.distanceMeters === 'number' && Number.isFinite(quote.distanceMeters)
      ? quote.distanceMeters
      : (quote.distanceKm ?? 0) * 1000;

  return computeDeliveryQuoteByMeters(exactMeters, branch, subtotal, quote.source);
}

function combineSignals(externalSignal?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    },
  };
}

/**
 * Busca sugerencias de direcciones en Chile usando Nominatim (OpenStreetMap).
 */
export async function searchChileAddresses(
  query: string,
  externalSignal?: AbortSignal,
): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 4) return [];

  const { signal, cleanup } = combineSignals(externalSignal);
  try {
    const url = `${NOMINATIM_ENDPOINT}?format=json&q=${encodeURIComponent(trimmed)}&limit=5&countrycodes=cl`;
    const response = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`Nominatim HTTP ${response.status}`);
    }

    const raw = (await response.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
    }>;

    return raw
      .map((item) => ({
        displayName: String(item.display_name ?? ''),
        coords: {
          lat: Number(item.lat),
          lng: Number(item.lon),
        },
      }))
      .filter(
        (item) =>
          item.displayName.length > 0 &&
          Number.isFinite(item.coords.lat) &&
          Number.isFinite(item.coords.lng),
      );
  } finally {
    cleanup();
  }
}

/**
 * Cotiza despacho por ruta OSRM desde la sucursal activa, con respaldo automático Haversine
 * si el servicio externo falla o excede el timeout.
 * Acepta un callback de subtotal para evaluar el monto vigente al resolver la petición.
 */
export async function quoteDeliveryForAddress(
  destCoords: Coordinates,
  branch: BranchConfig,
  subtotalOrGetter: number | (() => number),
  externalSignal?: AbortSignal,
): Promise<DeliveryQuote> {
  const { signal, cleanup } = combineSignals(externalSignal);
  const resolveSubtotal = () =>
    typeof subtotalOrGetter === 'function' ? subtotalOrGetter() : subtotalOrGetter;

  try {
    const url = `${OSRM_ROUTE_ENDPOINT}/${branch.coords.lng},${branch.coords.lat};${destCoords.lng},${destCoords.lat}?overview=false`;
    const response = await fetch(url, { signal });
    if (!response.ok) {
      throw new Error(`OSRM HTTP ${response.status}`);
    }

    const data = (await response.json()) as {
      code?: string;
      routes?: Array<{ distance?: number }>;
    };

    const routeDistance = data.routes?.[0]?.distance;
    if (data.code === 'Ok' && typeof routeDistance === 'number' && Number.isFinite(routeDistance)) {
      return computeDeliveryQuoteByMeters(routeDistance, branch, resolveSubtotal(), 'osrm');
    }
    throw new Error('OSRM sin ruta disponible');
  } catch (err) {
    // Si la petición fue cancelada por una nueva búsqueda, propagar cancelación.
    if (externalSignal?.aborted) {
      throw err;
    }

    // Respaldo seguro con distancia geodésica * factor urbano para no bloquear el pedido.
    const straightKm = calculateHaversineDistanceKm(branch.coords, destCoords);
    const estimatedMeters = straightKm * URBAN_ROUTE_FACTOR * 1000;
    return computeDeliveryQuoteByMeters(estimatedMeters, branch, resolveSubtotal(), 'haversine');
  } finally {
    cleanup();
  }
}
