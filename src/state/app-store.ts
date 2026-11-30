import { BRAND_CONFIG } from '../config/brand.ts';
import { getBranchById, getDefaultBranch } from '../config/branches.ts';
import {
  createIdleDeliveryQuote,
  createPickupDeliveryQuote,
} from '../services/delivery.ts';
import type {
  BranchConfig,
  BranchDistance,
  BranchSelectionSource,
  Coordinates,
  DeliveryMethod,
  DeliveryQuote,
  GeolocationUiState,
  MenuCategoryId,
  PaymentMethod,
} from '../types/domain.ts';
import type { StorageLike } from './cart-store.ts';

export interface AppState {
  readonly selectedBranchId: string;
  readonly branchSelectionSource: BranchSelectionSource;
  /** Sube con cada elección manual; permite descartar un GPS que respondió tarde. */
  readonly manualSelectionRevision: number;
  readonly branchDistances: readonly BranchDistance[];
  readonly geolocationState: GeolocationUiState;
  readonly geolocationMessage: string;
  readonly currentCategory: MenuCategoryId;
  readonly searchQuery: string;
  readonly deliveryMethod: DeliveryMethod;
  readonly selectedAddress: string;
  readonly selectedAddressCoords: Coordinates | null;
  readonly deliveryQuote: DeliveryQuote;
  readonly paymentMethod: PaymentMethod;
}

type AppListener = (state: AppState) => void;

function getBrowserStorage(custom?: StorageLike): StorageLike | null {
  if (custom) return custom;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class AppStore {
  private state: AppState;
  private listeners = new Set<AppListener>();
  private readonly storage: StorageLike | null;

  constructor(storage?: StorageLike) {
    this.storage = getBrowserStorage(storage);
    const savedBranch = getBranchById(
      this.storage?.getItem(BRAND_CONFIG.storageKeys.selectedBranch),
    );
    const initialBranch = savedBranch ?? getDefaultBranch();
    // Solo la elección manual se restaura como tal: un GPS de otra visita ya no es evidencia.
    const wasManual =
      savedBranch !== null &&
      this.storage?.getItem(BRAND_CONFIG.storageKeys.branchSource) === 'manual';

    this.state = {
      selectedBranchId: initialBranch.id,
      branchSelectionSource: wasManual ? 'manual' : 'default',
      manualSelectionRevision: 0,
      branchDistances: [],
      geolocationState: 'idle',
      geolocationMessage: '',
      currentCategory: 'all',
      searchQuery: '',
      deliveryMethod: 'delivery',
      selectedAddress: '',
      selectedAddressCoords: null,
      deliveryQuote: createIdleDeliveryQuote(),
      paymentMethod: 'Transferencia Bancaria',
    };
  }

  getState(): AppState {
    return this.state;
  }

  getSelectedBranch(): BranchConfig {
    return getBranchById(this.state.selectedBranchId) ?? getDefaultBranch();
  }

  subscribe(listener: AppListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(patch: Partial<AppState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener(this.state));
  }

  private persistSelection(branchId: string, source: BranchSelectionSource): void {
    try {
      this.storage?.setItem(BRAND_CONFIG.storageKeys.selectedBranch, branchId);
      this.storage?.setItem(BRAND_CONFIG.storageKeys.branchSource, source);
    } catch {
      // Ignorar fallo de almacenamiento en navegación privada.
    }
  }

  /** Una cotización calculada desde otra sucursal nunca se reutiliza. */
  private quoteForBranch(branch: BranchConfig): DeliveryQuote {
    if (this.state.deliveryMethod === 'pickup') return createPickupDeliveryQuote(branch);
    return branch.id === this.state.selectedBranchId
      ? this.state.deliveryQuote
      : createIdleDeliveryQuote();
  }

  selectBranch(branchId: string, source: BranchSelectionSource): BranchConfig {
    const branch = getBranchById(branchId) ?? getDefaultBranch();
    const isManual = source === 'manual';
    this.persistSelection(branch.id, source);

    // El aviso de una detección anterior deja de ser cierto; una búsqueda en curso se mantiene.
    const clearsNotice = isManual && this.state.geolocationState !== 'locating';

    this.setState({
      selectedBranchId: branch.id,
      branchSelectionSource: source,
      manualSelectionRevision: this.state.manualSelectionRevision + (isManual ? 1 : 0),
      deliveryQuote: this.quoteForBranch(branch),
      ...(clearsNotice ? { geolocationState: 'idle' as const, geolocationMessage: '' } : {}),
    });
    return branch;
  }

  setGeolocationLocating(): void {
    this.setState({
      geolocationState: 'locating',
      geolocationMessage: 'Buscando tu ubicación para sugerir la sucursal más cercana...',
    });
  }

  /** Aplica la sucursal detectada por GPS como destino del pedido. */
  setGeolocationSuccess(
    nearestBranch: BranchConfig,
    ranked: readonly BranchDistance[],
    message: string,
  ): void {
    this.persistSelection(nearestBranch.id, 'geolocation');
    this.setState({
      selectedBranchId: nearestBranch.id,
      branchSelectionSource: 'geolocation',
      branchDistances: [...ranked],
      geolocationState: 'located',
      geolocationMessage: message,
      deliveryQuote: this.quoteForBranch(nearestBranch),
    });
  }

  /** Publica distancias e informa, sin cambiar la sucursal que el cliente ya tiene. */
  setGeolocationKept(ranked: readonly BranchDistance[], message: string): void {
    this.setState({
      branchDistances: [...ranked],
      geolocationState: 'located',
      geolocationMessage: message,
    });
  }

  setGeolocationError(message: string): void {
    this.setState({
      geolocationState: 'error',
      geolocationMessage: message,
    });
  }

  clearGeolocationFeedback(): void {
    this.setState({
      geolocationState: 'idle',
      geolocationMessage: '',
    });
  }

  setCategory(category: MenuCategoryId): void {
    this.setState({ currentCategory: category });
  }

  setSearchQuery(query: string): void {
    this.setState({ searchQuery: query });
  }

  setDeliveryMethod(method: DeliveryMethod): void {
    const branch = this.getSelectedBranch();
    const deliveryQuote =
      method === 'pickup'
        ? createPickupDeliveryQuote(branch)
        : this.state.deliveryMethod === 'delivery'
          ? this.state.deliveryQuote
          : createIdleDeliveryQuote();

    this.setState({
      deliveryMethod: method,
      deliveryQuote,
    });
  }

  setSelectedAddress(address: string, coords: Coordinates | null): void {
    this.setState({
      selectedAddress: address,
      selectedAddressCoords: coords,
      deliveryQuote: coords ? this.state.deliveryQuote : createIdleDeliveryQuote(),
    });
  }

  setDeliveryQuote(quote: DeliveryQuote): void {
    this.setState({ deliveryQuote: quote });
  }

  setPaymentMethod(method: PaymentMethod): void {
    this.setState({ paymentMethod: method });
  }
}
