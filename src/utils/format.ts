import { BRAND_CONFIG } from '../config/brand.ts';

const clpFormatter = new Intl.NumberFormat(BRAND_CONFIG.locale, {
  style: 'currency',
  currency: BRAND_CONFIG.currency,
  maximumFractionDigits: 0,
});

/**
 * Formatea un monto entero en pesos chilenos (ej. $12.000).
 */
export function formatCLP(amount: number): string {
  const safeValue = Number.isFinite(amount) ? Math.round(amount) : 0;
  return clpFormatter.format(safeValue);
}

/**
 * Normaliza texto para búsquedas insensibles a tildes y mayúsculas.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Formatea minutos desde medianoche a HH:MM.
 */
export function formatMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0');
  const mm = String(normalized % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Formatea fecha/hora en zona horaria de Chile.
 */
export function formatChileDateTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat(BRAND_CONFIG.locale, {
    timeZone: BRAND_CONFIG.timeZone,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}
