/**
 * Absolut 360 — config.js (Día 3–4)
 * Configuración central de la tienda.
 * Cargar PRIMERO (después de security.js).
 */
// ============================================
// Absolut 360 — Configuración
// ============================================
const DEFAULT_IMAGE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='0%25' x2='100%25' y2='100%25'%3E%3Cstop offset='0%25' stop-color='%23667eea'/%3E%3Cstop offset='100%25' stop-color='%23764ba2'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='400' height='400' fill='url(%23g)'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='system-ui' font-size='18' fill='white' font-weight='bold'%3EProducto%3C/text%3E%3C/svg%3E";

const defaultProducts = [
  { id: 1, name: "PACK NETWORKING NFC", category: "Productos NFC", price: 109.00, oldPrice: null, stock: 40, rating: 4.8, reviews: 32, image: 'images/products/nfc-pack.jpg', inStock: true, offer: false, isNew: true, description: "Pack completo de networking con tarjetas NFC inteligentes para potenciar tu marca personal y profesional.", features: ["Tarjetas NFC", "Personalización", "App de gestión", "Diseño premium"], sku: "NFC-PACK-001", tag: "PACK" },
  { id: 2, name: "TARJETA DE PRESENTACIÓN DIGITAL NFC – INTELIGENTE Y PERSONALIZADA (ABSOLUT 360)", category: "Tecnología NFC", price: 90.00, oldPrice: null, stock: 99, rating: 4.9, reviews: 58, image: 'images/products/nfc-card.jpg', inStock: true, offer: false, isNew: true, description: "Conecta, comparte y destaca con la Tarjeta de Presentación Digital NFC de Absolut 360. Una solución innovadora, elegante y personalizada que te permite compartir tus datos de contacto, redes sociales y perfil profesional con solo acercar tu tarjeta a un celular compatible con NFC.\n\nIdeal para emprendedores, profesionales y empresas que buscan proyectar una imagen moderna, fortalecer su networking y generar nuevas oportunidades de negocio.\n\nAlternativa moderna y práctica a las tarjetas de presentación tradicionales. Ideal para reuniones, eventos, ferias y contactos comerciales.\n\nAbsolut 360: tu identidad profesional, siempre a un toque de distancia.", features: ["NFC inteligente", "Personalizable", "Perfil digital", "Redes sociales", "Diseño elegante"], sku: "NFC-TAR-002", tag: null },
  { id: 3, name: "WOWCARD NFC - TARJETA INTELIGENTE", category: "Productos NFC", price: 49.00, oldPrice: null, stock: 120, rating: 4.7, reviews: 41, image: 'images/products/wowcard.jpg', inStock: true, offer: true, isNew: false, description: "Tarjeta NFC inteligente Wowcard. Comparte tu información de contacto al instante.", features: ["Chip NFC", "Resistente", "Personalizable"], sku: "NFC-WOW-003", tag: null },
  { id: 4, name: "WOWRING NFC - ANILLO INTELIGENTE", category: "Productos NFC", price: 250.00, oldPrice: null, stock: 25, rating: 4.6, reviews: 18, image: 'images/products/wowring.jpg', inStock: true, offer: false, isNew: true, description: "Anillo inteligente con tecnología NFC. Discreto, moderno y siempre contigo.", features: ["Anillo NFC", "Acero premium", "Impermeable"], sku: "NFC-RING-004", tag: null },
  { id: 5, name: "CUADERNOS PUBLICITARIOS M1 PERSONALIZADOS X100", category: "Cuadernos", price: 1770.00, oldPrice: null, stock: 15, rating: 4.5, reviews: 12, image: 'images/products/notebook1.jpg', inStock: true, offer: false, isNew: false, description: "Cuadernos corporativos personalizados x100 unidades. Ideal para empresas y merchandising.", features: ["x100 und", "Logo personalizado", "Tapa dura"], sku: "CUA-M1-005", tag: null },
  { id: 6, name: "CUADERNOS PUBLICITARIOS M2 PERSONALIZADOS X100", category: "Cuadernos", price: 2950.00, oldPrice: null, stock: 10, rating: 4.5, reviews: 9, image: 'images/products/notebook2.jpg', inStock: true, offer: false, isNew: false, description: "Cuadernos publicitarios M2 personalizados x100. Acabado premium para tu marca.", features: ["x100 und", "Acabado premium", "Personalizable"], sku: "CUA-M2-006", tag: null },
  { id: 7, name: "CUADERNOS PUBLICITARIOS M3 PERSONALIZADOS X100", category: "Cuadernos", price: 3540.00, oldPrice: null, stock: 8, rating: 4.6, reviews: 7, image: 'images/products/notebook3.jpg', inStock: true, offer: false, isNew: false, description: "Línea M3 de cuadernos publicitarios x100. Máxima calidad corporativa.", features: ["x100 und", "Alta calidad", "Branding completo"], sku: "CUA-M3-007", tag: null },
  { id: 8, name: "CUADERNOS PUBLICITARIOS M4 PERSONALIZADOS X100", category: "Cuadernos", price: 1121.00, oldPrice: null, stock: 20, rating: 4.4, reviews: 14, image: 'images/products/notebook4.jpg', inStock: true, offer: false, isNew: false, description: "Cuadernos publicitarios M4 x100. Opción económica y profesional.", features: ["x100 und", "Económico", "Logo impresa"], sku: "CUA-M4-008", tag: null },
  { id: 9, name: "LANYARDS CORPORATIVOS PERSONALIZADOS", category: "Lanyards", price: 3.50, oldPrice: null, stock: 500, rating: 4.3, reviews: 22, image: 'images/products/lanyard.jpg', inStock: true, offer: false, isNew: false, description: "Lanyards personalizados con tu logo. Ideales para eventos y credenciales.", features: ["Full color", "Gancho metálico", "Pedido mínimo consultable"], sku: "LAN-001", tag: null },
  { id: 10, name: "TOMATODO PUBLICITARIO 750ML", category: "Tomatodos", price: 18.90, oldPrice: 22.00, stock: 80, rating: 4.5, reviews: 35, image: 'images/products/bottle.jpg', inStock: true, offer: true, isNew: false, description: "Tomatodo publicitario 750ml personalizable con logo de empresa.", features: ["750ml", "BPA free", "Impresión full color"], sku: "TOM-750", tag: null },
  { id: 11, name: "TAZA CERÁMICA PUBLICITARIA", category: "Tazas", price: 12.50, oldPrice: null, stock: 150, rating: 4.4, reviews: 28, image: 'images/products/mug.jpg', inStock: true, offer: false, isNew: false, description: "Taza de cerámica blanca para sublimación o impresión de logo.", features: ["Cerámica", "Sublimable", "Caja individual"], sku: "TAZ-001", tag: null },
  { id: 12, name: "KIT LAPICEROS CORPORATIVOS X50", category: "Lapiceros", price: 89.00, oldPrice: null, stock: 60, rating: 4.2, reviews: 19, image: 'images/products/pens.jpg', inStock: true, offer: false, isNew: false, description: "Kit de 50 lapiceros corporativos con grabado o impresión de marca.", features: ["x50 und", "Tinta azul", "Personalizable"], sku: "LAP-050", tag: null }
];

const COUPONS = {
  'BIENVENIDO10': { discount: 0.10, type: 'percent', min: 0 },
  'AHORRA20': { discount: 0.20, type: 'percent', min: 100 },
  'ENVIOGRATIS': { discount: 5, type: 'fixed', min: 30 }
};

// Sistema de fidelidad / lealtad
const LOYALTY = {
  pointsPerDollar: 1,
  redemptionRate: 100,
  levels: [
    { name: 'Bronce', min: 0, color: '#cd7f32', icon: '🥉', discount: 0 },
    { name: 'Plata', min: 500, color: '#c0c0c0', icon: '🥈', discount: 0.05 },
    { name: 'Oro', min: 2000, color: '#ffd700', icon: '🥇', discount: 0.10 },
    { name: 'Diamante', min: 5000, color: '#b9f2ff', icon: '💎', discount: 0.15 }
  ]
};

const LOYICARD = {
  enabled: true,
  registerUrl: 'https://app.loyicard.com/es/cm/ryaVAoK7',
  // QR oficial (archivo local). Si no carga, se genera uno con la URL.
  qrImage: 'loyicard-qr.png',
  brandName: 'Absolut 360 Club'
};


const defaultUsers = [
  { id: 1, name: 'Administrador', email: 'admin@tutienda.com', password: 'sha256$a1b2c3d4e5f60708$8dd87bc4093c288812c2cfd94d10e264d88e1f8c0659071a29668ba536690fa1', role: 'admin', phone: '', address: '', createdAt: '2026-01-01' },
  { id: 2, name: 'Cliente Demo', email: 'cliente@demo.com', password: 'sha256$b2c3d4e5f6070819$a5ce2001dd67fa05832dae8bd5e5b1767fd0f66f2558caf191feb81f2d95df5a', role: 'client', phone: '555-0100', address: 'Calle Demo 45', createdAt: '2026-02-15', points: 350, level: 'Bronce' }
];

const STORE_CONTACT = {
  /* Correo comercial (como en el video de Absolut 360). Cámbialo por el real. */
  email: 'comercial@absolut-360.com',
  whatsapp: '51901345791', // +51 901 345 791
  name: 'Absolut 360'
};

const EMAILJS_CONFIG = {
  enabled: true,
  publicKey: 'TU_PUBLIC_KEY',
  serviceId: 'TU_SERVICE_ID',
  templateId: 'TU_TEMPLATE_ID'
};

const ORDER_STATUSES = [
  { id: 'pendiente', label: 'Pendiente', class: 'low' },
  { id: 'pagado', label: 'Pagado', class: 'in' },
  { id: 'preparando', label: 'Preparando', class: 'offer' },
  { id: 'enviado', label: 'Enviado', class: 'in' },
  { id: 'entregado', label: 'Entregado', class: 'in' },
  { id: 'cancelado', label: 'Cancelado', class: 'out' }
];

const PAYMENT_STATUSES = [
  { id: 'pendiente', label: 'Pendiente de pago', class: 'low' },
  { id: 'prepagado', label: 'Prepagado', class: 'in' },
  { id: 'parcial', label: 'Pago parcial', class: 'offer' },
  { id: 'pagado', label: 'Pagado', class: 'in' },
  { id: 'anulado', label: 'Anulado', class: 'out' }
];

const USD_RATE = 3.75; // 1 USD ≈ 3.75 PEN
const IGV_RATE = 0.18;
const SHIPPING = { lima: 15, provincia: 25 };
const FREE_SHIPPING_MIN = 50; // S/ — como en el ticker del video
const STORE_CATEGORIES = [
  'Todos',
  'Página Web y Tienda',
  'Marketing Digital IA',
  'Branding Corporativo',
  'Eventos y BTL',
  'Consultoría Estratégica',
  'Tecnología NFC',
  'Productos NFC',
  'Actualización y Mantenimiento Web',
  'Antiestrés',
  'Artículos de Escritorio',
  'Calendarios',
  'Cuadernos',
  'Cuadros Publicitarios',
  'Lanyards',
  'Lapiceros',
  'Libretas Ecológicas',
  'Módulos Publicitarios',
  'Pagina web informativa',
  'Porta Taco',
  'Productos Publicitarios',
  'Resaltadores',
  'Tazas',
  'Tomatodos'
];

/** Lee EMAILJS_CONFIG + localStorage EMAILJS_KEYS */
function getEmailJSConfig() {
  const cfg = { ...EMAILJS_CONFIG };
  try {
    const saved = JSON.parse(localStorage.getItem('EMAILJS_KEYS') || 'null');
    if (saved && typeof saved === 'object') {
      if (saved.publicKey) cfg.publicKey = saved.publicKey;
      if (saved.serviceId) cfg.serviceId = saved.serviceId;
      if (saved.templateId) cfg.templateId = saved.templateId;
      if (saved.enabled != null) cfg.enabled = !!saved.enabled;
    }
  } catch (_) {}
  cfg.ready = !!(cfg.enabled && cfg.publicKey && cfg.publicKey !== 'TU_PUBLIC_KEY'
    && cfg.serviceId && cfg.serviceId !== 'TU_SERVICE_ID'
    && cfg.templateId && cfg.templateId !== 'TU_TEMPLATE_ID');
  return cfg;
}
function isEmailJSReady() {
  return getEmailJSConfig().ready && typeof emailjs !== 'undefined';
}
function orderStatusMeta(status) {
  const s = (status || 'pendiente').toLowerCase();
  return (ORDER_STATUSES || []).find(x => x.id === s) || (ORDER_STATUSES && ORDER_STATUSES[0]) || { id: status, label: status, class: 'low' };
}
function paymentStatusMeta(status) {
  const s = (status || 'pendiente').toLowerCase();
  return (PAYMENT_STATUSES || []).find(x => x.id === s) || (PAYMENT_STATUSES && PAYMENT_STATUSES[0]) || { id: status, label: status, class: 'low' };
}
