import type {
  BranchConfig,
  BranchGroup,
  BranchSchedule,
  DeliveryTier,
} from '../types/domain.ts';
import { escapeHtml } from '../utils/sanitize.ts';
import { RAW_KAMI_BRANCHES, type RawKamiBranch } from './branches-raw.ts';

/**
 * TODO(KAMISHUSHI-OPS): Ajustar tramos de despacho, radio máximo y monto mínimo de envío gratis
 * según la operación y cobertura real de cada local.
 */
const DEFAULT_DELIVERY_TIERS: readonly DeliveryTier[] = [
  { maxMeters: 800, cost: 1000 },
  { maxMeters: 2500, cost: 1500 },
  { maxMeters: 3500, cost: 2000 },
  { maxMeters: 4500, cost: 2500 },
  { maxMeters: 5500, cost: 3000 },
  { maxMeters: 6500, cost: 3500 },
  { maxMeters: 7500, cost: 4000 },
  { maxMeters: 8500, cost: 4500 },
  { maxMeters: 9500, cost: 5000 },
];

/**
 * TODO(KAMISHUSHI-OPS): Confirmar horarios de apertura y cierre exactos por local
 * (actualmente se usa la jornada estándar KamiSushi).
 */
const STANDARD_SCHEDULE: BranchSchedule = {
  0: { openMinutes: 17 * 60, closeMinutes: 21 * 60 + 30 }, // Domingo 17:00 - 21:30
  1: { openMinutes: 12 * 60, closeMinutes: 22 * 60 + 10 }, // Lunes 12:00 - 22:10
  2: { openMinutes: 12 * 60, closeMinutes: 22 * 60 + 10 }, // Martes
  3: { openMinutes: 12 * 60, closeMinutes: 22 * 60 + 10 }, // Miércoles
  4: { openMinutes: 12 * 60, closeMinutes: 22 * 60 + 10 }, // Jueves
  5: { openMinutes: 12 * 60, closeMinutes: 22 * 60 + 40 }, // Viernes 12:00 - 22:40
  6: { openMinutes: 12 * 60, closeMinutes: 22 * 60 + 40 }, // Sábado 12:00 - 22:40
};

const STANDARD_SCHEDULE_SUMMARY = [
  { label: 'Lunes a Jueves', hours: '12:00 a 22:10 hrs' },
  { label: 'Viernes y Sábado', hours: '12:00 a 22:40 hrs' },
  { label: 'Domingo', hours: '17:00 a 21:30 hrs' },
] as const;

const DEFAULT_BRANCH_SLUG = 'loprado';

function cleanText(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeSlug(rawUrl: string): string {
  return cleanText(rawUrl)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeCity(rawCity: string): string {
  const cleaned = cleanText(rawCity);
  const map: Record<string, string> = {
    Valparaiso: 'Valparaíso',
    Concepcion: 'Concepción',
    Chillan: 'Chillán',
    Curico: 'Curicó',
    Machali: 'Machalí',
  };
  return map[cleaned] ?? cleaned;
}

/**
 * El backend usa tres formas distintas; la UI muestra un solo vocabulario "Zona X".
 * Nota técnica: `quintanormal` (apiId: 97) conserva intencionalmente "Zona Oriente"
 * tal como lo entrega el JSON oficial de KamiSushi para respetar su clasificación operativa interna.
 */
const ZONE_ALIASES: Record<string, string> = {
  'Zona Centro': 'Zona Central',
  'Sur Chile': 'Zona Sur',
};

function normalizeZone(rawZone: string): string {
  const cleaned = cleanText(rawZone).replace(/^Zoona\b/i, 'Zona');
  return ZONE_ALIASES[cleaned] ?? cleaned;
}

const ADDRESS_PARTICLES = new Set(['de', 'del', 'y']);

/** Tildes de comunas, apellidos de calles y nombres propios que el backend entrega sin ellas. */
const ADDRESS_WORD_FIXES: Record<string, string> = {
  Americo: 'Américo',
  Araucania: 'Araucanía',
  Concepcion: 'Concepción',
  Conchali: 'Conchalí',
  Concon: 'Concón',
  Curacavi: 'Curacaví',
  Errazuriz: 'Errázuriz',
  Henriquez: 'Henríquez',
  Hipico: 'Hípico',
  Joaquin: 'Joaquín',
  Jose: 'José',
  Larrain: 'Larraín',
  Maipu: 'Maipú',
  Maria: 'María',
  Martin: 'Martín',
  Ohiggins: "O'Higgins",
  "O'higgins": "O'Higgins",
  Quilpúe: 'Quilpué',
  Raul: 'Raúl',
  Rodriguez: 'Rodríguez',
  Roman: 'Román',
  Valdes: 'Valdés',
  Valparaiso: 'Valparaíso',
};

const SHORT_NAME_OVERRIDES: Record<string, string> = {
  concepcion2: 'Concepción Centro (Orompello)',
  collao: 'Concepción Collao',
};

/**
 * Lleva a formato título las palabras que llegan TODO EN MAYÚSCULAS o todo en minúsculas.
 * Las que ya son mixtas o contienen números (ej. "ST10") se respetan.
 */
function normalizeAddress(rawAddress: string): string {
  const spaced = cleanText(rawAddress).replace(/\.(?=\p{L})/gu, '. ');
  const titled = spaced.replace(/[\p{L}\p{N}']+/gu, (token, offset: number) => {
    if (/\p{N}/u.test(token)) return token;

    const lower = token.toLocaleLowerCase('es-CL');
    const isShouting = token.length > 1 && token === token.toLocaleUpperCase('es-CL');
    let word = token;
    if (isShouting || token === lower) {
      word =
        offset > 0 && ADDRESS_PARTICLES.has(lower)
          ? lower
          : lower.charAt(0).toLocaleUpperCase('es-CL') + lower.slice(1);
    }
    return ADDRESS_WORD_FIXES[word] ?? word;
  });
  return titled.replace(/\bde La (?=Paz|Araucanía)/g, 'de la ').replace(/\bBio Bio\b/g, 'Biobío');
}

function normalizeShortName(rawName: string): string {
  const cleaned = cleanText(rawName);
  const fixes: Record<string, string> = {
    'Estacion Central': 'Estación Central',
    Conchali: 'Conchalí',
    'San Joaquin': 'San Joaquín',
    Curacavi: 'Curacaví',
    'Viña del mar': 'Viña del Mar',
    'Con Con': 'Concón',
    Quilpúe: 'Quilpué',
    Valparaiso: 'Valparaíso',
  };
  return fixes[cleaned] ?? cleaned;
}

const COMMUNE_BY_SLUG: Record<string, string> = {
  colina: 'Colina',
  valemana: 'Villa Alemana',
  concon: 'Concón',
  quillota: 'Quillota',
  lacalera: 'La Calera',
  lapintana: 'La Pintana',
  patiorenca: 'Renca',
  patiolasrejas: 'Estación Central',
  patioegana: 'Ñuñoa',
  elsalto: 'Recoleta',
  elsalto2: 'Recoleta',
  sanpablo: 'Lo Prado',
  quintanormal: 'Quinta Normal',
  losangeles: 'Los Ángeles',
  laflorida2: 'La Florida',
  puentealto3: 'Puente Alto',
  chiguayante2: 'Chiguayante',
  losandes: 'Los Andes',
  quilpue: 'Quilpué',
};

const COMMUNE_CANONICAL: Record<string, string> = {
  maipu: 'Maipú',
  conchali: 'Conchalí',
  'san joaquin': 'San Joaquín',
  'estacion central': 'Estación Central',
  curacavi: 'Curacaví',
  quilpue: 'Quilpué',
  'quilpúe': 'Quilpué',
  valparaiso: 'Valparaíso',
  'viña del mar': 'Viña del Mar',
  concepcion: 'Concepción',
  chiguayante: 'Chiguayante',
  buin: 'Buin',
  'san pedro de la paz': 'San Pedro de la Paz',
  'la florida': 'La Florida',
  'puente alto': 'Puente Alto',
  penalolen: 'Peñalolén',
  peñalolen: 'Peñalolén',
  nunoa: 'Ñuñoa',
  ñuñoa: 'Ñuñoa',
  machali: 'Machalí',
  chillan: 'Chillán',
  curico: 'Curicó',
  'los angeles': 'Los Ángeles',
  'los ángeles': 'Los Ángeles',
  talagante: 'Talagante',
  paine: 'Paine',
  melipilla: 'Melipilla',
  renca: 'Renca',
  huechuraba: 'Huechuraba',
  quilicura: 'Quilicura',
  recoleta: 'Recoleta',
  independencia: 'Independencia',
  cerrillos: 'Cerrillos',
  'padre hurtado': 'Padre Hurtado',
  penaflor: 'Peñaflor',
  peñaflor: 'Peñaflor',
  'lo prado': 'Lo Prado',
  'lo espejo': 'Lo Espejo',
  'la cisterna': 'La Cisterna',
  'la granja': 'La Granja',
  'san bernardo': 'San Bernardo',
  'san miguel': 'San Miguel',
  'san ramon': 'San Ramón',
  'san ramón': 'San Ramón',
  'pedro aguirre cerda': 'Pedro Aguirre Cerda',
  'las condes': 'Las Condes',
  macul: 'Macul',
  providencia: 'Providencia',
  'el bosque': 'El Bosque',
  santiago: 'Santiago',
  colina: 'Colina',
  rancagua: 'Rancagua',
  tome: 'Tomé',
  tomé: 'Tomé',
  coronel: 'Coronel',
  talcahuano: 'Talcahuano',
  hualpen: 'Hualpén',
  hualpén: 'Hualpén',
  penco: 'Penco',
  temuco: 'Temuco',
  talca: 'Talca',
  'san felipe': 'San Felipe',
  coquimbo: 'Coquimbo',
  'la serena': 'La Serena',
  rengo: 'Rengo',
  'los andes': 'Los Andes',
  valdivia: 'Valdivia',
};

function stripAccentsLower(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function inferCommune(rawAddress: string, slug: string, city: string): string {
  if (COMMUNE_BY_SLUG[slug]) {
    return COMMUNE_BY_SLUG[slug];
  }

  const cleanedAddress = cleanText(rawAddress);
  const segments = cleanedAddress
    .split(',')
    .map((part) => cleanText(part))
    .filter((part) => part.length > 0 && !/^regi[oó]n\b/i.test(part) && !/^local\b/i.test(part));

  if (segments.length >= 2) {
    const candidateRaw = segments[segments.length - 1] ?? '';
    const withoutLocal = cleanText(candidateRaw.replace(/^local\s+[^.,]+\.?\s*/i, ''));
    const normalizedKey = stripAccentsLower(withoutLocal);
    if (COMMUNE_CANONICAL[normalizedKey]) {
      return COMMUNE_CANONICAL[normalizedKey];
    }
    if (withoutLocal && !/\d/.test(withoutLocal)) {
      return withoutLocal;
    }
  }

  return city;
}

export function normalizeWhatsappPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  return digits.startsWith('56') ? digits : `56${digits}`;
}

function normalizeBankName(rawBank: string): string {
  const cleaned = cleanText(rawBank);
  if (/ita[uú]/i.test(cleaned)) return 'Banco Itaú';
  if (/santander/i.test(cleaned)) return 'Banco Santander';
  if (/scotiabank/i.test(cleaned)) return 'Banco Scotiabank';
  return cleaned;
}

function normalizeAccountNumber(rawAccount?: string): string {
  return cleanText(rawAccount ?? '').replace(/^\*+/, '').trim();
}

function isValidChileCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -56 &&
    lat <= -17 &&
    lng >= -76 &&
    lng <= -66
  );
}

export const UNVERIFIED_TRANSFER_USER_MESSAGE =
  'Datos de transferencia de esta sucursal pendientes de verificación con KamiSushi; selecciona Efectivo/Débito al recibir o confirma los datos por WhatsApp directo con el local.';

export type TransferAnomalyCode =
  | 'missing_account'
  | 'invalid_rut_dv'
  | 'shared_account_conflict'
  | 'shared_rut_conflict';

export interface BranchTransferAnomaly {
  readonly branchId: string;
  readonly reasons: readonly TransferAnomalyCode[];
}

export function normalizeRut(rut: string): string {
  return rut.replace(/[^0-9kK]/g, '').toUpperCase();
}

/**
 * Valida un RUT chileno usando el algoritmo oficial Módulo 11.
 */
export function isValidChileanRut(rut: string): boolean {
  const clean = normalizeRut(rut);
  if (clean.length < 2) return false;

  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  if (!/^\d+$/.test(body) || Number(body) <= 0) return false;

  let sum = 0;
  let multiplier = 2;
  for (let i = body.length - 1; i >= 0; i -= 1) {
    sum += Number(body[i]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }

  const remainder = 11 - (sum % 11);
  const expectedDv = remainder === 11 ? '0' : remainder === 10 ? 'K' : String(remainder);
  return dv === expectedDv;
}

export function normalizeLegalEntity(legal: string): string {
  return legal
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Audita consistencia bancaria y matemática RUT Módulo 11 sobre el catálogo completo.
 * Detecta: cuenta faltante, RUT con DV inválido, cuentas repetidas con distinta razón social/RUT
 * y RUT repetidos entre razones sociales diferentes.
 */
export function auditBranchTransferAnomalies(
  branches: readonly Pick<BranchConfig, 'id' | 'transferDetails'>[],
): readonly BranchTransferAnomaly[] {
  const byAccount = new Map<string, Pick<BranchConfig, 'id' | 'transferDetails'>[]>();
  const byRut = new Map<string, Pick<BranchConfig, 'id' | 'transferDetails'>[]>();

  for (const branch of branches) {
    const td = branch.transferDetails;
    const strippedAcc = td.accountNumber.trim().replace(/^0+/, '');
    if (strippedAcc) {
      const accountKey = `${normalizeLegalEntity(td.bank)}|${strippedAcc}`;
      const list = byAccount.get(accountKey) ?? [];
      list.push(branch);
      byAccount.set(accountKey, list);
    }

    const rutKey = normalizeRut(td.rut);
    if (rutKey) {
      const list = byRut.get(rutKey) ?? [];
      list.push(branch);
      byRut.set(rutKey, list);
    }
  }

  const reasonsByBranch = new Map<string, Set<TransferAnomalyCode>>();
  const addReason = (branchId: string, reason: TransferAnomalyCode) => {
    const set = reasonsByBranch.get(branchId) ?? new Set<TransferAnomalyCode>();
    set.add(reason);
    reasonsByBranch.set(branchId, set);
  };

  for (const group of byAccount.values()) {
    if (group.length < 2) continue;
    const entities = new Set(
      group.map(
        (b) => `${normalizeLegalEntity(b.transferDetails.accountHolder)}|${normalizeRut(b.transferDetails.rut)}`,
      ),
    );
    if (entities.size > 1) {
      for (const b of group) {
        addReason(b.id, 'shared_account_conflict');
      }
    }
  }

  for (const group of byRut.values()) {
    if (group.length < 2) continue;
    const legalEntities = new Set(group.map((b) => normalizeLegalEntity(b.transferDetails.accountHolder)));
    if (legalEntities.size > 1) {
      for (const b of group) {
        addReason(b.id, 'shared_rut_conflict');
      }
    }
  }

  for (const branch of branches) {
    if (!branch.transferDetails.accountNumber.trim()) {
      addReason(branch.id, 'missing_account');
    }
    if (!isValidChileanRut(branch.transferDetails.rut)) {
      addReason(branch.id, 'invalid_rut_dv');
    }
  }

  return branches
    .filter((branch) => reasonsByBranch.has(branch.id))
    .map((branch) => ({
      branchId: branch.id,
      reasons: [...(reasonsByBranch.get(branch.id) ?? [])],
    }));
}

function applyTransferVerification(branches: readonly BranchConfig[]): readonly BranchConfig[] {
  const anomalies = auditBranchTransferAnomalies(branches);
  const flaggedIds = new Set(anomalies.map((item) => item.branchId));

  return branches.map((branch) => {
    const isVerified = !flaggedIds.has(branch.id);
    if (isVerified) {
      return {
        ...branch,
        hasVerifiedTransferDetails: true,
      };
    }
    return {
      ...branch,
      hasVerifiedTransferDetails: false,
      transferValidationWarning: UNVERIFIED_TRANSFER_USER_MESSAGE,
    };
  });
}

function mapRawBranch(raw: RawKamiBranch): BranchConfig {
  const slug = normalizeSlug(raw.url);
  const shortName = SHORT_NAME_OVERRIDES[slug] ?? normalizeShortName(raw.name);
  const city = normalizeCity(raw.city);
  const zone = normalizeZone(raw.zone);
  const address = normalizeAddress(raw.address);
  const commune = inferCommune(raw.address, slug, city);
  const lat = raw.coordinates.latitude;
  const lng = raw.coordinates.longitude;
  const whatsappPhone = normalizeWhatsappPhone(raw.phones[0] ?? '');
  const secondaryPhoneRaw = raw.phones[1] ? normalizeWhatsappPhone(raw.phones[1]) : '';
  const secondaryPhone =
    secondaryPhoneRaw && secondaryPhoneRaw !== whatsappPhone ? secondaryPhoneRaw : undefined;

  const hasValidCoords = isValidChileCoordinates(lat, lng);
  const hasValidPhone = /^56\d{9,10}$/.test(whatsappPhone);
  const isPlaceholderData = !(hasValidCoords && address.length > 0 && hasValidPhone);

  return {
    id: slug,
    slug,
    apiId: raw.id,
    name: `Kami Sushi ${shortName}`,
    shortName,
    city,
    zone,
    commune,
    address,
    ...(secondaryPhone ? { referenceNote: `Teléfono secundario: +${secondaryPhone}` } : {}),
    coords: { lat, lng },
    whatsappPhone,
    ...(secondaryPhone ? { secondaryPhone } : {}),
    isActive: true,
    isDefault: slug === DEFAULT_BRANCH_SLUG,
    isPlaceholderData,
    hasVerifiedTransferDetails: true,
    maxDistanceKm: 9.5,
    freeShippingThreshold: 25000,
    deliveryTiers: DEFAULT_DELIVERY_TIERS,
    schedule: STANDARD_SCHEDULE,
    scheduleSummary: STANDARD_SCHEDULE_SUMMARY,
    googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    transferDetails: {
      bank: normalizeBankName(raw.bank),
      rut: cleanText(raw.dni),
      accountHolder: cleanText(raw.legal),
      accountType: 'Cuenta Corriente',
      accountNumber: normalizeAccountNumber(raw.account),
      email: '',
    },
  };
}

/**
 * Catálogo oficial de sucursales de KamiSushi en Chile.
 */
export const BRANCHES: readonly BranchConfig[] = applyTransferVerification(
  RAW_KAMI_BRANCHES.map(mapRawBranch),
);

export function getActiveBranches(
  branches: readonly BranchConfig[] = BRANCHES,
): BranchConfig[] {
  return branches.filter((branch) => branch.isActive);
}

export function getDefaultBranch(
  branches: readonly BranchConfig[] = BRANCHES,
): BranchConfig {
  const active = getActiveBranches(branches);
  const flaggedDefault = active.find((branch) => branch.isDefault);
  const first = flaggedDefault ?? active[0] ?? branches[0];
  if (!first) {
    throw new Error('No hay sucursales configuradas en KamiSushi.');
  }
  return first;
}

export function getBranchById(
  id: string | null | undefined,
  branches: readonly BranchConfig[] = BRANCHES,
): BranchConfig | null {
  if (!id) return null;
  return getActiveBranches(branches).find((branch) => branch.id === id) ?? null;
}

export function getBranchGroupLabel(branch: BranchConfig): string {
  if (branch.city === 'Santiago' && branch.zone) {
    return `Santiago — ${branch.zone}`;
  }
  return branch.city;
}

/**
 * Agrupa sucursales por Ciudad / Zona (Santiago por zona primero, luego regiones)
 * y ordena alfabéticamente dentro de cada grupo para selectores móviles rápidos.
 */
export function groupBranchesForSelect(
  branches: readonly BranchConfig[] = getActiveBranches(),
): BranchGroup[] {
  const map = new Map<string, BranchConfig[]>();

  for (const branch of branches) {
    const label = getBranchGroupLabel(branch);
    const list = map.get(label) ?? [];
    list.push(branch);
    map.set(label, list);
  }

  return [...map.entries()]
    .map(([label, items]) => ({
      label,
      branches: [...items].sort((a, b) => a.shortName.localeCompare(b.shortName, 'es-CL')),
    }))
    .sort((a, b) => {
      const aStgo = a.label.startsWith('Santiago — ');
      const bStgo = b.label.startsWith('Santiago — ');
      if (aStgo && !bStgo) return -1;
      if (!aStgo && bStgo) return 1;
      return a.label.localeCompare(b.label, 'es-CL');
    });
}

/** Texto de cada <option>: agrega la comuna solo cuando el nombre no la dice ya. */
export function formatBranchOptionLabel(branch: BranchConfig): string {
  return branch.shortName.includes(branch.commune)
    ? branch.shortName
    : `${branch.shortName} — ${branch.commune}`;
}

export function renderGroupedBranchOptionsHtml(
  branches: readonly BranchConfig[] = getActiveBranches(),
): string {
  return groupBranchesForSelect(branches)
    .map(
      (group) =>
        `<optgroup label="${escapeHtml(group.label)} (${group.branches.length})">${group.branches
          .map(
            (branch) =>
              `<option value="${escapeHtml(branch.id)}">${escapeHtml(formatBranchOptionLabel(branch))}</option>`,
          )
          .join('')}</optgroup>`,
    )
    .join('');
}
