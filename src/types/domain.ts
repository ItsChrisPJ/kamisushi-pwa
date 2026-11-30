/**
 * Tipos de dominio centrales de KamiSushi PWA.
 * Nota: Se evita sintaxis TS con emisión runtime (enum, parameter properties)
 * para compatibilidad directa con Node type-stripping en pruebas.
 */

export interface Coordinates {
  readonly lat: number;
  readonly lng: number;
}

export interface UserPosition extends Coordinates {
  /** Radio de incertidumbre informado por el dispositivo; null si no lo entrega. */
  readonly accuracyMeters: number | null;
}

export interface DaySchedule {
  /** Minutos desde las 00:00 (ej. 12:00 = 720). */
  readonly openMinutes: number;
  /** Minutos desde las 00:00 (ej. 22:30 = 1350). */
  readonly closeMinutes: number;
}

/** Mapa por día de semana JS (0 = Domingo ... 6 = Sábado). */
export type BranchSchedule = Record<number, DaySchedule | null>;

export interface DeliveryTier {
  readonly maxMeters: number;
  readonly cost: number;
}

export interface TransferDetails {
  readonly bank: string;
  readonly rut: string;
  readonly accountHolder: string;
  readonly accountType: string;
  readonly accountNumber: string;
  readonly email: string;
}

export interface BranchConfig {
  readonly id: string;
  readonly slug: string;
  readonly apiId?: number;
  readonly name: string;
  readonly shortName: string;
  readonly city: string;
  readonly zone: string;
  readonly commune: string;
  readonly address: string;
  readonly referenceNote?: string;
  readonly coords: Coordinates;
  readonly whatsappPhone: string;
  readonly secondaryPhone?: string;
  readonly isActive: boolean;
  readonly isDefault?: boolean;
  /** Marca explícita cuando los datos son referenciales y deben confirmarse con KamiSushi. */
  readonly isPlaceholderData: boolean;
  /** True cuando la cuenta bancaria y el RUT Módulo 11 de la sucursal son consistentes. */
  readonly hasVerifiedTransferDetails: boolean;
  /** Aviso operativo cuando la transferencia bancaria está bloqueada temporalmente por verificación pendiente. */
  readonly transferValidationWarning?: string;
  readonly maxDistanceKm: number;
  readonly freeShippingThreshold: number;
  readonly deliveryTiers: readonly DeliveryTier[];
  readonly schedule: BranchSchedule;
  readonly scheduleSummary: readonly { readonly label: string; readonly hours: string }[];
  readonly googleMapsUrl: string;
  readonly transferDetails: TransferDetails;
}

export interface BranchGroup {
  readonly label: string;
  readonly branches: readonly BranchConfig[];
}

export type MenuCategoryId =
  | 'all'
  | 'promos'
  | 'entradas'
  | 'sushiburger'
  | 'gohan'
  | 'sinarroz';

export interface MenuCategory {
  readonly id: MenuCategoryId;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
}

export type BadgeType = 'hot' | 'best' | '';

export interface MenuItem {
  readonly id: string;
  readonly title: string;
  readonly price: number;
  readonly category: Exclude<MenuCategoryId, 'all'>;
  readonly desc: string;
  readonly badge: string;
  readonly badgeType?: BadgeType;
  readonly img: string;
}

export type BuilderProductType = 'roll' | 'sushiburger' | 'gohan' | 'handroll';

export interface BuilderProductOption {
  readonly type: BuilderProductType;
  readonly name: string;
  readonly label: string;
  readonly basePrice: number;
  readonly maxExtras: number;
}

export interface BuilderSelectableOption {
  readonly value: string;
  readonly label: string;
  readonly extraCost?: number;
}

export interface BuilderConfig {
  readonly productTypes: readonly BuilderProductOption[];
  readonly wraps: readonly BuilderSelectableOption[];
  readonly proteins: readonly BuilderSelectableOption[];
  readonly extras: readonly BuilderSelectableOption[];
  readonly sauces: readonly BuilderSelectableOption[];
}

export interface RollBuilderState {
  type: BuilderProductType;
  typeName: string;
  basePrice: number;
  wrap: string;
  wrapExtraCost: number;
  protein: string;
  proteinExtraCost: number;
  extras: string[];
  sauce: string;
}

export interface CartItem {
  readonly id: string;
  readonly title: string;
  readonly price: number;
  qty: number;
  readonly isCustom?: boolean;
}

export type DeliveryMethod = 'delivery' | 'pickup';

export type PaymentMethod =
  | 'Transferencia Bancaria'
  | 'Débito / Crédito'
  | 'Efectivo al Recibir'
  | 'JUNAEB / PLUXEE';

export type DeliveryQuoteStatus =
  | 'idle'
  | 'calculating'
  | 'quoted'
  | 'out_of_range'
  | 'fallback'
  | 'error';

export type DeliveryQuoteSource = 'osrm' | 'haversine' | 'pickup' | 'none';

export interface DeliveryQuote {
  readonly status: DeliveryQuoteStatus;
  readonly distanceKm: number | null;
  readonly distanceMeters?: number | null;
  readonly cost: number;
  readonly source: DeliveryQuoteSource;
  readonly message: string;
  readonly isFreeByThreshold?: boolean;
}

export type GeolocationErrorCode =
  | 'UNSUPPORTED'
  | 'INSECURE_CONTEXT'
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'UNKNOWN';

export interface GeolocationFailure {
  readonly code: GeolocationErrorCode;
  readonly message: string;
}

export interface BranchDistance {
  readonly branch: BranchConfig;
  readonly distanceKm: number;
}

export interface NearestBranchResult {
  readonly nearest: BranchDistance;
  readonly ranked: readonly BranchDistance[];
}

export interface BranchOpenStatus {
  readonly isOpen: boolean;
  readonly label: string;
  readonly nextOpenText: string;
}

export type BranchSelectionSource = 'default' | 'geolocation' | 'manual';

export type GeolocationUiState = 'idle' | 'locating' | 'located' | 'error';

export interface AddressSuggestion {
  readonly displayName: string;
  readonly coords: Coordinates;
}

export interface OrderPayload {
  readonly brandName: string;
  readonly branch: BranchConfig;
  /** Cómo quedó asignada la sucursal: GPS, elección del cliente o preselección. */
  readonly branchSelectionSource: BranchSelectionSource;
  readonly items: readonly CartItem[];
  readonly deliveryMethod: DeliveryMethod;
  readonly paymentMethod: PaymentMethod;
  readonly customerName: string;
  readonly deliveryAddress: string;
  readonly addressNotes: string;
  readonly deliveryQuote: DeliveryQuote;
  readonly timestamp?: Date;
}

export interface OrderValidationErrors {
  readonly cart?: string;
  readonly branch?: string;
  readonly placeholderBranch?: string;
  readonly transferPayment?: string;
  readonly customerName?: string;
  readonly deliveryAddress?: string;
  readonly deliveryCoverage?: string;
}

export interface OrderValidationResult {
  readonly valid: boolean;
  readonly errors: OrderValidationErrors;
}
