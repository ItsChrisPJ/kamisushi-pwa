/**
 * Configuración global de marca para KamiSushi.
 */

export const BRAND_CONFIG = {
  appVersion: '20261130.5',
  name: 'KamiSushi',
  displayName: 'KAMISUSHI',
  tagline: 'Sushi artesanal, promos y handrolls a tu puerta',
  description:
    'Pide tus rolls, promociones, sushiburgers y gohan en KamiSushi. Selecciona tu sucursal más cercana y envía tu pedido ordenado por WhatsApp.',
  locale: 'es-CL',
  currency: 'CLP',
  timeZone: 'America/Santiago',
  domainUrl: 'https://www.kamisushi.cl',
  instagramHandle: '@kamisushi.cl',
  instagramUrl: 'https://instagram.com/kamisushi.cl',
  facebookLabel: 'KamiSushi Chile',
  facebookUrl: 'https://facebook.com',
  customerService: {
    whatsappPhone: '56934464720',
    whatsappDisplay: '+56 9 3446 4720',
    email: 'servicioalcliente@sushikamisushi.cl',
  },
  transferReceiptNote: 'Envía tu comprobante en el chat de WhatsApp de la sucursal seleccionada.',
  /**
   * Modo vista previa comercial. Cambiar a `false` cuando KamiSushi confirme
   * horarios por local y tarifas de despacho definitivas.
   */
  isDemoPreview: true,
  demoBannerText:
    'Prototipo comercial PWA multi-sucursal (96 locales) — Horarios y tarifas de despacho referenciales sujetos a confirmación operativa',
  storageKeys: {
    cart: 'kamisushi:cart:v1',
    selectedBranch: 'kamisushi:selected-branch:v1',
    branchSource: 'kamisushi:selected-branch-source:v1',
    pwaDismissed: 'kamisushi:pwa-dismissed:v1',
  },
} as const;
