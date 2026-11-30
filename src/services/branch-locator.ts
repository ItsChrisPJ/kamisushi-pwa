import { BRAND_CONFIG } from '../config/brand.ts';
import { BRANCHES, getActiveBranches } from '../config/branches.ts';
import type {
  BranchConfig,
  BranchDistance,
  BranchOpenStatus,
  Coordinates,
  NearestBranchResult,
} from '../types/domain.ts';
import { formatMinutesToHHMM } from '../utils/format.ts';

const EARTH_RADIUS_KM = 6371;
const WEEKDAY_NAMES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

const EN_WEEKDAY_TO_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Calcula la distancia geodésica en kilómetros entre dos coordenadas usando Haversine.
 */
export function calculateHaversineDistanceKm(
  origin: Coordinates,
  target: Coordinates,
): number {
  const dLat = toRadians(target.lat - origin.lat);
  const dLng = toRadians(target.lng - origin.lng);
  const lat1 = toRadians(origin.lat);
  const lat2 = toRadians(target.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Ordena las sucursales activas de la más cercana a la más lejana.
 */
export function rankBranchesByDistance(
  userCoords: Coordinates,
  branches: readonly BranchConfig[] = BRANCHES,
): BranchDistance[] {
  return getActiveBranches(branches)
    .map((branch) => ({
      branch,
      distanceKm: Number(
        calculateHaversineDistanceKm(userCoords, branch.coords).toFixed(2),
      ),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

/**
 * Retorna la sucursal activa más cercana y el ranking completo.
 */
export function findNearestBranch(
  userCoords: Coordinates,
  branches: readonly BranchConfig[] = BRANCHES,
): NearestBranchResult | null {
  const ranked = rankBranchesByDistance(userCoords, branches);
  const nearest = ranked[0];
  if (!nearest) return null;
  return { nearest, ranked };
}

/**
 * Obtiene día (0-6) y minutos desde 00:00 en zona horaria America/Santiago
 * usando Intl.DateTimeFormat.formatToParts (evita parseo frágil de cadenas locales).
 */
export function getZonedDayAndMinutes(
  date: Date = new Date(),
  timeZone: string = BRAND_CONFIG.timeZone,
): { dayIndex: number; totalMinutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const weekdayPart = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hourPart = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minutePart = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  const dayIndex = EN_WEEKDAY_TO_INDEX[weekdayPart] ?? 1;
  const normalizedHour = hourPart === 24 ? 0 : hourPart;
  return {
    dayIndex,
    totalMinutes: normalizedHour * 60 + minutePart,
  };
}

/**
 * Determina si una sucursal se encuentra abierta actualmente y cuándo abre la próxima vez.
 */
export function getBranchOpenStatus(
  branch: BranchConfig,
  now: Date = new Date(),
): BranchOpenStatus {
  const { dayIndex, totalMinutes } = getZonedDayAndMinutes(now);
  const todaySchedule = branch.schedule[dayIndex] ?? null;

  if (
    todaySchedule &&
    totalMinutes >= todaySchedule.openMinutes &&
    totalMinutes < todaySchedule.closeMinutes
  ) {
    return {
      isOpen: true,
      label: `ABIERTO AHORA • ${branch.shortName}`,
      nextOpenText: `Cierra a las ${formatMinutesToHHMM(todaySchedule.closeMinutes)}`,
    };
  }

  if (todaySchedule && totalMinutes < todaySchedule.openMinutes) {
    return {
      isOpen: false,
      label: `LOCAL CERRADO • ${branch.shortName}`,
      nextOpenText: `hoy a las ${formatMinutesToHHMM(todaySchedule.openMinutes)}`,
    };
  }

  for (let offset = 1; offset <= 7; offset++) {
    const nextDay = (dayIndex + offset) % 7;
    const nextSchedule = branch.schedule[nextDay] ?? null;
    if (nextSchedule) {
      const dayLabel = offset === 1 ? 'mañana' : `el ${WEEKDAY_NAMES[nextDay]}`;
      return {
        isOpen: false,
        label: `LOCAL CERRADO • ${branch.shortName}`,
        nextOpenText: `${dayLabel} a las ${formatMinutesToHHMM(nextSchedule.openMinutes)}`,
      };
    }
  }

  return {
    isOpen: false,
    label: `LOCAL CERRADO • ${branch.shortName}`,
    nextOpenText: 'próximamente',
  };
}
