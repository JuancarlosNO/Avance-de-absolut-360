/**
 * Absolut 360 — js/state.js (Día 3–4)
 * Estado global + persistencia localStorage
 * Requiere: config.js
 */
// ============================================
// ESTADO GLOBAL
// ============================================
let products = (() => {
  try {
    const ver = localStorage.getItem('productsVersion');
    const saved = JSON.parse(localStorage.getItem('products'));
    if (ver !== 'abs360-v3' || !Array.isArray(saved) || !saved.length) {
      localStorage.setItem('products', JSON.stringify(defaultProducts));
      localStorage.setItem('productsVersion', 'abs360-v3');
      return structuredClone(defaultProducts);
    }
    // Migrar si aún son categorías viejas
    const oldCats = ['Electrónica', 'Ropa', 'Hogar', 'Deportes'];
    if (saved.some(p => oldCats.includes(p.category))) {
      localStorage.setItem('products', JSON.stringify(defaultProducts));
      localStorage.setItem('productsVersion', 'abs360-v3');
      return structuredClone(defaultProducts);
    }
    // Si imagen es el SVG genérico "Producto", refrescar imágenes desde default
    const needsImg = saved.some(p => !p.image || (typeof p.image === 'string' && p.image.includes('Producto%3C')));
    if (needsImg) {
      const byId = Object.fromEntries(defaultProducts.map(d => [d.id, d.image]));
      saved.forEach(p => { if (byId[p.id]) p.image = byId[p.id]; });
      localStorage.setItem('products', JSON.stringify(saved));
    }
    return saved;
  } catch (_) {}
  localStorage.setItem('productsVersion', 'abs360-v3');
  return structuredClone(defaultProducts);
})();
let users = JSON.parse(localStorage.getItem('users')) || structuredClone(defaultUsers);
// Día 6: migrar contraseñas en texto plano a hash (demo), sin romper el login
try {
  if (typeof hashPlainUsers === 'function' && hashPlainUsers(users) > 0) {
    localStorage.setItem('users', JSON.stringify(users));
  }
} catch (_) {}
let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let appliedCoupon = null;
let favorites = JSON.parse(localStorage.getItem('favorites')) || [];
let recentlyViewed = JSON.parse(localStorage.getItem('recentlyViewed')) || [];
let compareList = JSON.parse(localStorage.getItem('compareList')) || [];
let orders = JSON.parse(localStorage.getItem('orders')) || [];


let productReviews = JSON.parse(localStorage.getItem('productReviews') || '{}');
function saveReviews() {
  localStorage.setItem('productReviews', JSON.stringify(productReviews));
}
function getProductReviews(productId) {
  const key = String(productId);
  return Array.isArray(productReviews[key]) ? productReviews[key] : [];
}
function getReviewStats(productId) {
  const list = getProductReviews(productId);
  if (!list.length) return { count: 0, avg: 0 };
  const sum = list.reduce((s, r) => s + (Number(r.rating) || 0), 0);
  return { count: list.length, avg: Math.round((sum / list.length) * 10) / 10 };
}
function syncProductReviewMeta(productId) {
  const p = typeof getProduct === 'function' ? getProduct(productId) : products.find(x => x.id === productId);
  if (!p) return;
  const st = getReviewStats(productId);
  if (st.count > 0) {
    p.rating = st.avg;
    p.reviews = st.count;
    if (typeof saveProducts === 'function') saveProducts();
  }
}


let quotes = JSON.parse(localStorage.getItem('quotes') || '[]');
function saveQuotes() { localStorage.setItem('quotes', JSON.stringify(quotes)); }

// ============================================
// PERSISTENCIA
// ============================================
function saveProducts() { localStorage.setItem('products', JSON.stringify(products)); }
function saveUsers() { localStorage.setItem('users', JSON.stringify(users)); }
function saveCurrentUser() { localStorage.setItem('currentUser', JSON.stringify(currentUser)); }
function saveCart() { localStorage.setItem('cart', JSON.stringify(cart)); updateCartUI(); }
function saveFavorites() { localStorage.setItem('favorites', JSON.stringify(favorites)); try { updateHeaderFavCount(); } catch (_) {} }
function saveRecentlyViewed() { localStorage.setItem('recentlyViewed', JSON.stringify(recentlyViewed)); }
function saveCompare() { localStorage.setItem('compareList', JSON.stringify(compareList)); }
function saveOrders() { localStorage.setItem('orders', JSON.stringify(orders)); }




/* cart-id-normalize */
(function normalizeCartAndStock() {
  try {
    if (Array.isArray(products)) {
      products.forEach(p => {
        if (p.inStock === undefined || p.inStock === null) {
          p.inStock = !(Number(p.stock) <= 0);
        }
      });
    }
    if (Array.isArray(cart)) {
      cart = cart.map(i => ({ id: Number(i.id), qty: Math.max(1, Number(i.qty) || 1) }))
        .filter(i => i.id && !isNaN(i.id));
      try { localStorage.setItem('cart', JSON.stringify(cart)); } catch (_) {}
    }
  } catch (e) { console.warn('normalizeCart', e); }
})();
