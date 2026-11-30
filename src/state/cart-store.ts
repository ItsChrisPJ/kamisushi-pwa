import { BRAND_CONFIG } from '../config/brand.ts';
import type { CartItem, DeliveryQuote } from '../types/domain.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface CartSummary {
  readonly totalQty: number;
  readonly subtotal: number;
  readonly deliveryCost: number;
  readonly total: number;
}

type CartListener = (items: readonly CartItem[]) => void;

function getSafeStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidCartItem(raw: unknown): raw is CartItem {
  if (typeof raw !== 'object' || raw === null) return false;
  const candidate = raw as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    candidate.id.length > 0 &&
    typeof candidate.title === 'string' &&
    candidate.title.length > 0 &&
    typeof candidate.price === 'number' &&
    Number.isFinite(candidate.price) &&
    candidate.price >= 0 &&
    typeof candidate.qty === 'number' &&
    Number.isInteger(candidate.qty) &&
    candidate.qty > 0
  );
}

/**
 * Store observable del carrito con persistencia segura en localStorage.
 */
export class CartStore {
  private items: CartItem[] = [];
  private listeners = new Set<CartListener>();
  private readonly storage: StorageLike | null;
  private readonly storageKey: string;

  constructor(
    storage?: StorageLike,
    storageKey: string = BRAND_CONFIG.storageKeys.cart,
  ) {
    this.storage = getSafeStorage(storage);
    this.storageKey = storageKey;
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(this.storageKey);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      this.items = parsed.filter(isValidCartItem).map((item) => ({ ...item }));
    } catch {
      this.items = [];
    }
  }

  private persist(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(this.storageKey, JSON.stringify(this.items));
    } catch {
      // Ignorar errores de cuota llena en modo privado.
    }
  }

  private notify(): void {
    const snapshot = this.getItems();
    this.listeners.forEach((listener) => listener(snapshot));
  }

  subscribe(listener: CartListener): () => void {
    this.listeners.add(listener);
    listener(this.getItems());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getItems(): readonly CartItem[] {
    return this.items.map((item) => ({ ...item }));
  }

  addItem(item: { id: string; title: string; price: number }): void {
    const existing = this.items.find((i) => !i.isCustom && i.id === item.id);
    if (existing) {
      existing.qty += 1;
    } else {
      this.items.push({
        id: item.id,
        title: item.title,
        price: item.price,
        qty: 1,
        isCustom: false,
      });
    }
    this.persist();
    this.notify();
  }

  addCustomItem(title: string, price: number): void {
    const uniqueId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.items.push({
      id: uniqueId,
      title,
      price,
      qty: 1,
      isCustom: true,
    });
    this.persist();
    this.notify();
  }

  updateQuantity(id: string, delta: number): void {
    const index = this.items.findIndex((i) => i.id === id);
    if (index === -1) return;
    const item = this.items[index];
    if (!item) return;

    const nextQty = item.qty + delta;
    if (nextQty <= 0) {
      this.items.splice(index, 1);
    } else {
      item.qty = nextQty;
    }
    this.persist();
    this.notify();
  }

  removeItem(id: string): void {
    const next = this.items.filter((i) => i.id !== id);
    if (next.length === this.items.length) return;
    this.items = next;
    this.persist();
    this.notify();
  }

  clear(): void {
    this.items = [];
    this.persist();
    this.notify();
  }

  getSummary(deliveryQuote?: DeliveryQuote | null): CartSummary {
    const totalQty = this.items.reduce((acc, item) => acc + item.qty, 0);
    const subtotal = this.items.reduce((acc, item) => acc + item.price * item.qty, 0);
    const deliveryCost = subtotal > 0 && deliveryQuote ? deliveryQuote.cost : 0;
    return {
      totalQty,
      subtotal,
      deliveryCost,
      total: subtotal + deliveryCost,
    };
  }
}
