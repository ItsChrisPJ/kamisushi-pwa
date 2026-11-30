/**
 * Colección de pictogramas SVG para KamiSushi PWA.
 */

export const PICTO: Record<string, string> = {
  all: `<svg class="picto-svg" viewBox="0 0 64 64" width="24" height="24" aria-hidden="true">
    <circle cx="32" cy="32" r="28" fill="#18181f" stroke="#ffb703" stroke-width="3"/>
    <circle cx="32" cy="34" r="18" fill="#ffffff" stroke="#2d3748" stroke-width="2.5"/>
    <circle cx="32" cy="34" r="14" fill="#2d3748"/>
    <path d="M26 34 A6 6 0 0 1 38 34 A6 6 0 0 1 26 34" fill="#e6192e"/>
    <circle cx="35" cy="31" r="3.5" fill="#4ecdc4"/>
    <circle cx="28" cy="37" r="3" fill="#ffb703"/>
  </svg>`,

  promos: `<svg class="picto-svg" viewBox="0 0 64 64" width="24" height="24" aria-hidden="true">
    <rect x="8" y="20" width="48" height="34" rx="6" fill="#e6192e" stroke="#ffffff" stroke-width="2.5"/>
    <rect x="12" y="24" width="40" height="26" rx="4" fill="#18181f"/>
    <circle cx="22" cy="37" r="7" fill="#ffffff" stroke="#ffb703" stroke-width="2"/>
    <circle cx="22" cy="37" r="3.5" fill="#e6192e"/>
    <circle cx="42" cy="37" r="7" fill="#ffffff" stroke="#4ecdc4" stroke-width="2"/>
    <circle cx="42" cy="37" r="3.5" fill="#ffb703"/>
    <path d="M32 6 C32 6 22 14 26 22 C28 26 36 26 38 22 C42 14 32 6 32 6 Z" fill="#ffb703" stroke="#e6192e" stroke-width="2"/>
  </svg>`,

  entradas: `<svg class="picto-svg" viewBox="0 0 64 64" width="24" height="24" aria-hidden="true">
    <circle cx="42" cy="38" r="14" fill="#ffb703" stroke="#d4a373" stroke-width="3" stroke-dasharray="4 2"/>
    <circle cx="42" cy="38" r="8" fill="#ffffff"/>
    <circle cx="42" cy="38" r="4" fill="#e6192e"/>
    <path d="M12 46 C12 30 24 16 38 20 C42 22 38 28 32 28 C22 28 18 36 22 46 Z" fill="#ffb703" stroke="#e76f51" stroke-width="2.5"/>
  </svg>`,

  sushiburger: `<svg class="picto-svg" viewBox="0 0 64 64" width="24" height="24" aria-hidden="true">
    <path d="M10 28 C10 14 54 14 54 28 Z" fill="#ffffff" stroke="#d4a373" stroke-width="3"/>
    <rect x="8" y="30" width="48" height="6" rx="3" fill="#4ecdc4" stroke="#2b9348" stroke-width="1.5"/>
    <rect x="12" y="38" width="40" height="8" rx="4" fill="#e6192e" stroke="#800f2f" stroke-width="1.5"/>
    <path d="M12 48 C12 56 52 56 52 48 Z" fill="#ffffff" stroke="#d4a373" stroke-width="3"/>
  </svg>`,

  gohan: `<svg class="picto-svg" viewBox="0 0 64 64" width="24" height="24" aria-hidden="true">
    <path d="M10 32 L16 52 C18 56 46 56 48 52 L54 32 Z" fill="#18181f" stroke="#e6192e" stroke-width="3"/>
    <circle cx="24" cy="26" r="6" fill="#e6192e" stroke="#ffffff" stroke-width="1.5"/>
    <circle cx="38" cy="24" r="6" fill="#4ecdc4" stroke="#ffffff" stroke-width="1.5"/>
    <circle cx="30" cy="20" r="5" fill="#ffb703" stroke="#ffffff" stroke-width="1.5"/>
  </svg>`,

  sinarroz: `<svg class="picto-svg" viewBox="0 0 64 64" width="24" height="24" aria-hidden="true">
    <circle cx="32" cy="32" r="22" fill="#4ecdc4" stroke="#2b9348" stroke-width="3"/>
    <circle cx="32" cy="32" r="16" fill="#e6192e" stroke="#ffffff" stroke-width="2"/>
    <circle cx="32" cy="32" r="9" fill="#ffffff"/>
    <circle cx="29" cy="30" r="4" fill="#ffb703"/>
  </svg>`,

  cart: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/>
    <path d="M3 6h18"/>
    <path d="M16 10a4 4 0 0 1-8 0"/>
  </svg>`,

  location: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
    <circle cx="12" cy="10" r="3"/>
  </svg>`,

  compass: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10"/>
    <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
  </svg>`,

  clock: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10"/>
    <polyline points="12 6 12 12 16 14"/>
  </svg>`,

  check: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12"/>
  </svg>`,

  plus: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <line x1="12" y1="5" x2="12" y2="19"/>
    <line x1="5" y1="12" x2="19" y2="12"/>
  </svg>`,

  search: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="8"/>
    <line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>`,

  phone: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
  </svg>`,

  info: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="16" x2="12" y2="12"/>
    <line x1="12" y1="8" x2="12.01" y2="8"/>
  </svg>`,

  card: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="1" y="4" width="22" height="16" rx="2" ry="2"/>
    <line x1="1" y1="10" x2="23" y2="10"/>
  </svg>`,

  house: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>`,

  tools: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
  </svg>`,

  bank: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <line x1="3" y1="22" x2="21" y2="22"/>
    <line x1="6" y1="18" x2="6" y2="11"/>
    <line x1="10" y1="18" x2="10" y2="11"/>
    <line x1="14" y1="18" x2="14" y2="11"/>
    <line x1="18" y1="18" x2="18" y2="11"/>
    <polygon points="12 2 20 7 4 7"/>
  </svg>`,

  takeout: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 9h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Z"/>
    <path d="m3 9 2.45-4.9A2 2 0 0 1 7.24 3h9.52a2 2 0 0 1 1.8 1.1L21 9"/>
  </svg>`,

  delivery: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="18.5" cy="17.5" r="3.5"/>
    <circle cx="5.5" cy="17.5" r="3.5"/>
    <circle cx="15" cy="5" r="1"/>
    <path d="M12 17.5V14l-3-3 4-3 2 3h2"/>
  </svg>`,

  whatsapp: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
    <path d="M12 2a10 10 0 0 0-8.54 15.2L2 22l4.94-1.3A10 10 0 1 0 12 2Zm5.46 14.12c-.23.65-1.35 1.24-1.87 1.31-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.66-.61-2.92-1.26-4.82-4.2-4.97-4.4-.14-.2-1.18-1.57-1.18-3s.75-2.12 1.01-2.41c.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .9 2.15.07.14.12.31.02.5-.1.2-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.38 1.47.3.14.47.12.64-.07.18-.2.74-.86.94-1.16.2-.29.4-.24.67-.14.27.1 1.73.81 2.02.96.3.15.49.22.56.34.07.13.07.72-.16 1.37Z"/>
  </svg>`,

  star: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="16" height="16" fill="#ffb703" aria-hidden="true">
    <path d="M12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26Z"/>
  </svg>`,

  chopsticks: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <line x1="4" y1="20" x2="20" y2="4"/>
    <line x1="8" y1="20" x2="20" y2="8"/>
  </svg>`,

  copy: `<svg class="picto-svg inline-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
  </svg>`,
};

export function iconMarkup(name: string): string {
  return PICTO[name] ?? '';
}

export function hydratePictograms(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-picto]').forEach((el) => {
    const key = el.getAttribute('data-picto');
    if (key && PICTO[key]) {
      el.innerHTML = PICTO[key];
    }
  });
}
