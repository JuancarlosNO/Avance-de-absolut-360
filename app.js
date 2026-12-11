/**
 * Absolut 360 — app.js (core UI + init)
 * Día 3–4: lógica de catálogo, filtros, dashboard, tema e init.
 * Cargar DESPUÉS de: config.js → js/state.js → js/quotes-email.js → js/auth.js → js/cart-checkout.js
 */
// ============================================
// Absolut 360 Store — UI Core
// ============================================

function getLoyiCardRegisterUrl() {
  return LOYICARD.registerUrl;
}

function getLoyiCardQrUrl(size = 160) {
  // Preferir el QR oficial subido; fallback generado
  if (LOYICARD.qrImage) return LOYICARD.qrImage;
  const data = encodeURIComponent(getLoyiCardRegisterUrl());
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${data}`;
}

function openLoyiCardRegister() {
  const url = getLoyiCardRegisterUrl();
  localStorage.setItem('loyicard_register_clicked', '1');
  if (currentUser) {
    localStorage.setItem('loyicard_register_user_' + currentUser.id, new Date().toISOString());
  }
  window.open(url, '_blank', 'noopener,noreferrer');
  showToast('📱 Abriendo tu tarjeta LoyiCard…');
}

function hasClickedLoyiCardRegister() {
  if (!currentUser) return localStorage.getItem('loyicard_register_clicked') === '1';
  return !!localStorage.getItem('loyicard_register_user_' + currentUser.id);
}

function getUserLevel(points) {
  return LOYALTY.levels.slice().reverse().find(l => points >= l.min) || LOYALTY.levels[0];
}

function getUserPoints() {
  if (!currentUser) return 0;
  return currentUser.points || 0;
}

function syncUserPoints() {
  if (!currentUser) return;
  const idx = users.findIndex(u => u.id === currentUser.id);
  if (idx !== -1) {
    users[idx].points = currentUser.points || 0;
    users[idx].level = currentUser.level || getUserLevel(currentUser.points || 0).name;
    saveUsers();
  }
  saveCurrentUser();
}

function awardPoints(amount) {
  if (!isLoggedIn() || !isClient()) return 0;
  const pts = Math.floor(Number(amount) * LOYALTY.pointsPerDollar);
  if (pts <= 0) return 0;
  currentUser.points = (currentUser.points || 0) + pts;
  currentUser.level = getUserLevel(currentUser.points).name;
  syncUserPoints();
  showToast(`🎉 +${pts} puntos · Nivel ${currentUser.level}`);
  return pts;
}

function redeemPoints() {
  if (!isLoggedIn() || !isClient()) {
    showToast('Inicia sesión para canjear puntos', 'warning');
    return;
  }
  const pts = getUserPoints();
  const discount = Math.floor(pts / LOYALTY.redemptionRate);
  if (discount < 1) {
    showToast('Necesitas al menos 100 puntos para canjear', 'warning');
    return;
  }
  // Guardar cupón especial de puntos
  appliedCoupon = 'POINTS_REDEEM';
  window._pointsRedeemDiscount = discount;
  window._pointsRedeemCost = discount * LOYALTY.redemptionRate;
  renderCart();
  showToast(`💰 S/ ${discount} de descuento con puntos aplicado`);
}

function cancelPointsRedeem() {
  if (appliedCoupon === 'POINTS_REDEEM') {
    appliedCoupon = null;
    window._pointsRedeemDiscount = 0;
    window._pointsRedeemCost = 0;
    renderCart();
  }
}

function getRecommendations(limit = 6) {
  if (!products.length) return [];
  const preferredCats = new Set();
  favorites.forEach(id => {
    const p = getProduct(id);
    if (p) preferredCats.add(p.category);
  });
  recentlyViewed.forEach(id => {
    const p = getProduct(id);
    if (p) preferredCats.add(p.category);
  });
  const exclude = new Set([...favorites, ...recentlyViewed, ...cart.map(c => c.id)]);
  let scored = products
    .filter(p => p.inStock && p.stock > 0 && !exclude.has(p.id))
    .map(p => {
      let score = (p.rating || 0) * 10 + Math.min(p.reviews || 0, 50) * 0.2;
      if (preferredCats.has(p.category)) score += 25;
      if (p.offer) score += 8;
      if (p.isNew) score += 5;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score);
  if (scored.length < limit) {
    const more = products
      .filter(p => p.inStock && !scored.some(s => s.p.id === p.id))
      .map(p => ({ p, score: p.rating || 0 }));
    scored = scored.concat(more);
  }
  return scored.slice(0, limit).map(s => s.p);
}


// defaultUsers vive en config.js (no duplicar)

// ============================================
// UTILIDADES
// ============================================
function showToast(message, type = 'success') {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = `toast show ${type}`;
  setTimeout(() => toast.classList.remove('show'), 3200);
}

function formatPrice(n) {
  const pen = Number(n) || 0;
  return `S/ ${pen.toFixed(2)}`;
}
function formatPricePen(n) { return `S/ ${Number(n).toFixed(2)}`; }
function formatPriceUsd(n) { return `S/ ${Number(n).toFixed(2)}`; }
function formatPriceHTML(n) {
  const pen = Number(n) || 0;
  return `<span class="price-pen">S/ ${pen.toFixed(2)}</span>`;
}
function priceWithIgv(n) { return Number(n) * (1 + IGV_RATE); }
function igvAmount(n) { return Number(n) * IGV_RATE; }




/* Progress bar día 8-10 */
(function absProgressBar() {
  try {
    const bar = document.createElement('div');
    bar.className = 'abs-progress';
    bar.id = 'absProgress';
    document.documentElement.appendChild(bar);
    requestAnimationFrame(() => { bar.className = (bar.className.replace(/\bpct-\d+/g,'') + ' pct-40').trim(); });
    window.addEventListener('DOMContentLoaded', () => {
      bar.className = (bar.className.replace(/\bpct-\d+/g,'') + ' pct-85').trim();
    });
    window.addEventListener('load', () => {
      bar.className = (bar.className.replace(/\bpct-\d+/g,'') + ' pct-100').trim();
      bar.classList.add('done');
      setTimeout(() => bar.remove(), 600);
    });
  } catch (_) {}
})();

function getProduct(id) {
  if (!Array.isArray(products)) return null;
  return products.find(p => Number(p.id) === Number(id)) || null;
}
function getCartTotal() {
  if (!Array.isArray(cart)) return 0;
  return cart.reduce((sum, item) => {
    const p = getProduct(item.id);
    const qty = Number(item.qty) || 0;
    return sum + (p ? Number(p.price || 0) * qty : 0);
  }, 0);
}
function getCartCount() {
  if (!Array.isArray(cart)) return 0;
  return cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
}
/** Quita del carrito ítems cuyo producto ya no existe */
function sanitizeCart() {
  if (!Array.isArray(cart)) { cart = []; return false; }
  const before = cart.length;
  cart = cart.filter(item => {
    const p = getProduct(item.id);
    return p && (p.inStock !== false) && (Number(item.qty) || 0) > 0;
  });
  if (cart.length !== before) {
    try {
      if (typeof saveCart === 'function') saveCart();
      else localStorage.setItem('cart', JSON.stringify(cart));
    } catch (_) {}
    return true;
  }
  return false;
}

function openModal(modal) { if (modal) { modal.classList.add('show'); document.body.classList.add('modal-open'); } }
function closeModal(modal) {
  if (modal) {
    modal.classList.remove('show');
    if (!document.querySelector('.modal-overlay.show')) document.body.classList.remove('modal-open');
  }
}


// ============================================
// FAVORITOS
// ============================================
function toggleFavorite(productId) {
  if (!isLoggedIn()) {
    showToast('Inicia sesión para guardar favoritos', 'warning');
    openModal(document.getElementById('authModal'));
    return;
  }
  const idx = favorites.indexOf(productId);
  const product = getProduct(productId);
  if (!product) return;
  if (idx === -1) {
    favorites.push(productId);
    showToast(`❤️ "${product.name}" en favoritos`);
  } else {
    favorites.splice(idx, 1);
    showToast(`🤍 Eliminado de favoritos`);
  }
  saveFavorites();
  updateFavoriteButtons(productId);
  if (document.getElementById('productsGrid')) renderProducts(getFilteredProducts());
  if (document.getElementById('offersGrid')) initOffersPage();
  if (document.getElementById('clientDashboard')?.classList.contains('show')) renderClientDashboard();
}

function updateFavoriteButtons(productId) {
  const isFav = favorites.includes(productId);
  document.querySelectorAll(`[onclick*="toggleFavorite(${productId})"], #detailFavoriteBtn`).forEach(btn => {
    if (btn.id === 'detailFavoriteBtn' || btn.classList.contains('btn-favorite-float')) {
      btn.innerHTML = isFav ? '<span class="heart-icon">❤️</span>' : '<span class="heart-icon">🤍</span>';
      btn.classList.toggle('active', isFav);
    } else if (btn.classList.contains('btn-favorite')) {
      btn.innerHTML = isFav ? '❤️' : '🤍';
      btn.classList.toggle('active', isFav);
    }
  });
}

// ============================================
// RECIÉN VISTOS + COMPARAR
// ============================================
function addToRecentlyViewed(id) {
  recentlyViewed = [id, ...recentlyViewed.filter(x => x !== id)].slice(0, 8);
  saveRecentlyViewed();
}

function toggleCompare(productId) {
  const idx = compareList.indexOf(productId);
  if (idx === -1) {
    if (compareList.length >= 3) {
      showToast('Máximo 3 productos para comparar', 'warning');
      return;
    }
    compareList.push(productId);
    showToast('Añadido a comparación');
  } else {
    compareList.splice(idx, 1);
    showToast('Eliminado de comparación');
  }
  saveCompare();
  updateCompareBar();
}

function updateCompareBar() {
  let bar = document.getElementById('compareBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'compareBar';
    bar.className = 'compare-bar';
    document.body.appendChild(bar);
  }
  if (compareList.length === 0) {
    bar.classList.remove('show');
    return;
  }
  bar.innerHTML = `
    <div class="compare-items">
      ${compareList.map(id => {
        const p = getProduct(id);
        return p ? `<div class="compare-chip"><img src="${p.image}"><span>${p.name.slice(0,18)}...</span><button data-action="toggleCompare" data-arg="${id}">×</button></div>` : '';
      }).join('')}
    </div>
    <button class="btn-primary" data-action="openCompareModal">Comparar (${compareList.length})</button>
    <button class="btn-ghost" data-action="clearCompare">Limpiar</button>
  `;
  bar.classList.add('show');
}

function openCompareModal() {
  if (compareList.length < 2) {
    showToast('Selecciona al menos 2 productos', 'warning');
    return;
  }
  let modal = document.getElementById('compareModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'compareModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal modal-compare">
        <button class="modal-close" data-close>&times;</button>
        <h2>⚖️ Comparar Productos</h2>
        <div id="compareContent" class="compare-table-wrap"></div>
      </div>`;
    document.body.appendChild(modal);
    modal.querySelector('[data-close]').onclick = () => closeModal(modal);
    modal.onclick = e => { if (e.target === modal) closeModal(modal); };
  }
  const items = compareList.map(id => getProduct(id)).filter(Boolean);
  const fields = [
    { key: 'image', label: '' },
    { key: 'name', label: 'Producto' },
    { key: 'price', label: 'Precio' },
    { key: 'rating', label: 'Valoración' },
    { key: 'stock', label: 'Stock' },
    { key: 'category', label: 'Categoría' },
    { key: 'features', label: 'Características' }
  ];
  document.getElementById('compareContent').innerHTML = `
    <table class="compare-table">
      <thead><tr><th></th>${items.map(p => `<th>${p.name}</th>`).join('')}</tr></thead>
      <tbody>
        ${fields.map(f => {
          if (f.key === 'image') return `<tr><td></td>${items.map(p => `<td><img src="${p.image}" class="compare-img"></td>`).join('')}</tr>`;
          if (f.key === 'price') return `<tr><td>${f.label}</td>${items.map(p => `<td><strong>${formatPrice(p.price)}</strong></td>`).join('')}</tr>`;
          if (f.key === 'features') return `<tr><td>${f.label}</td>${items.map(p => `<td><ul class="mini-features">${(p.features||[]).slice(0,4).map(x=>`<li>${x}</li>`).join('')}</ul></td>`).join('')}</tr>`;
          return `<tr><td>${f.label}</td>${items.map(p => `<td>${p[f.key] ?? '-'}</td>`).join('')}</tr>`;
        }).join('')}
        <tr><td></td>${items.map(p => `<td><button class="btn-primary btn-sm" data-action="addToCartCloseCompare" data-arg="${p.id}">Agregar</button></td>`).join('')}</tr>
      </tbody>
    </table>`;
  openModal(modal);
}

// ============================================
// RENDER PRODUCTOS
// ============================================
function showProductSkeletons(containerId = 'productsGrid', n = 6) {
  const target = document.getElementById(containerId);
  if (!target) return;
  target.innerHTML = Array.from({ length: n }, () => `
    <article class="product-card abs-card abs-skeleton" aria-hidden="true">
      <div class="sk-img"></div>
      <div class="product-info">
        <div class="sk-line sk-w40"></div>
        <div class="sk-line sk-w90"></div>
        <div class="sk-line sk-w60"></div>
        <div class="sk-btn"></div>
      </div>
    </article>`).join('');
}
window.showProductSkeletons = showProductSkeletons;

function renderProducts(list, containerId = 'productsGrid') {
  const target = document.getElementById(containerId);
  if (!target) return;

  // Limpia sin innerHTML de tarjetas (CSP-safe)
  while (target.firstChild) target.removeChild(target.firstChild);

  if (!list || list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state abs-empty';
    empty.innerHTML = '<div class="abs-empty-icon">🔍</div><h3>No encontramos productos</h3><p>Prueba otra categoría o limpia los filtros</p>';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-secondary';
    btn.setAttribute('data-action', 'resetProductFilters');
    btn.textContent = 'Ver todos';
    empty.appendChild(btn);
    target.appendChild(empty);
    return;
  }

  const fallback = (typeof DEFAULT_IMAGE !== 'undefined' && DEFAULT_IMAGE) ? DEFAULT_IMAGE : 'images/products/nfc-card.jpg';
  const esc = (typeof escapeHtml === 'function') ? escapeHtml : (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const frag = document.createDocumentFragment();

  list.forEach((p, i) => {
    const name = String(p.name || 'Producto');
    const shortName = name.length > 52 ? name.slice(0, 50) + '…' : name;
    const rating = Number(p.rating) || 0;
    const stars = '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));
    const available = p.inStock !== false && Number(p.stock) > 0;
    const imgSrc = (typeof p.image === 'string' && p.image && !/[<>"']/.test(p.image)) ? p.image : fallback;
    const waText = encodeURIComponent('Hola Absolut 360, quiero consultar por: ' + name + ' — S/ ' + Number(p.price || 0).toFixed(2));

    const article = document.createElement('article');
    article.className = 'product-card abs-card anim-stagger-' + Math.min(i, 12)
      + (!available ? ' out-of-stock' : '')
      + (p.offer ? ' on-offer' : '');

    // Imagen
    const imgWrap = document.createElement('div');
    imgWrap.className = 'product-image';
    imgWrap.setAttribute('data-action', 'openQuickView');
    imgWrap.setAttribute('data-arg', String(p.id));
    imgWrap.setAttribute('role', 'button');
    imgWrap.tabIndex = 0;
    imgWrap.setAttribute('aria-label', 'Ver ' + name);

    const img = document.createElement('img');
    img.alt = name;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 400;
    img.height = 400;
    img.src = imgSrc;
    img.addEventListener('error', function once() {
      img.removeEventListener('error', once);
      if (img.src.indexOf(fallback) === -1) img.src = fallback;
    });
    imgWrap.appendChild(img);

    if (p.offer) {
      const b = document.createElement('span');
      b.className = 'badge-offer abs-badge-offer';
      b.textContent = 'OFERTA';
      imgWrap.appendChild(b);
    }
    if (p.isNew) {
      const b = document.createElement('span');
      b.className = 'badge-new abs-badge-new';
      b.textContent = 'NUEVO';
      imgWrap.appendChild(b);
    }
    if (!available) {
      const b = document.createElement('span');
      b.className = 'badge-stock';
      b.textContent = 'AGOTADO';
      imgWrap.appendChild(b);
    } else if (Number(p.stock) <= 5) {
      const b = document.createElement('span');
      b.className = 'badge-low-stock';
      b.textContent = 'Quedan ' + p.stock;
      imgWrap.appendChild(b);
    }
    const hint = document.createElement('span');
    hint.className = 'quick-view-hint';
    hint.textContent = 'Ver detalle';
    imgWrap.appendChild(hint);

    imgWrap.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); imgWrap.click(); }
    });

    // Info
    const info = document.createElement('div');
    info.className = 'product-info';

    const meta = document.createElement('div');
    meta.className = 'product-meta-row';
    const cat = document.createElement('span');
    cat.className = 'product-category';
    cat.textContent = p.category || '';
    meta.appendChild(cat);
    if (rating) {
      const rat = document.createElement('span');
      rat.className = 'product-rating';
      rat.title = rating + '/5';
      rat.textContent = stars + ' ';
      const small = document.createElement('small');
      small.textContent = '(' + (p.reviews || 0) + ')';
      rat.appendChild(small);
      meta.appendChild(rat);
    }
    info.appendChild(meta);

    const h3 = document.createElement('h3');
    h3.className = 'product-name';
    h3.setAttribute('data-action', 'openQuickView');
    h3.setAttribute('data-arg', String(p.id));
    h3.title = name;
    h3.textContent = shortName;
    info.appendChild(h3);

    if (p.tag) {
      const tag = document.createElement('span');
      tag.className = 'product-tag';
      tag.textContent = p.tag;
      info.appendChild(tag);
    }

    const priceRow = document.createElement('div');
    priceRow.className = 'price-row dual-price';
    const price = document.createElement('span');
    price.className = 'price';
    if (typeof formatPriceHTML === 'function') {
      price.innerHTML = formatPriceHTML(p.price); // solo genera <span class="price-pen">S/ x</span>
    } else {
      price.textContent = 'S/ ' + Number(p.price || 0).toFixed(2);
    }
    priceRow.appendChild(price);
    if (p.oldPrice) {
      const old = document.createElement('span');
      old.className = 'old-price';
      old.textContent = typeof formatPricePen === 'function' ? formatPricePen(p.oldPrice) : String(p.oldPrice);
      priceRow.appendChild(old);
    }
    info.appendChild(priceRow);

    const cta = document.createElement('div');
    cta.className = 'product-cta-row';
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn-add-cart abs-add';
    if (!available) addBtn.disabled = true;
    addBtn.setAttribute('data-action', 'addToCartOpen');
    addBtn.setAttribute('data-arg', String(p.id));
    addBtn.setAttribute('data-stop', '1');
    addBtn.textContent = available ? 'Agregar al carrito' : 'AGOTADO';
    cta.appendChild(addBtn);

    const wa = document.createElement('a');
    wa.className = 'btn-wa-card';
    wa.href = 'https://wa.me/51901345791?text=' + waText;
    wa.target = '_blank';
    wa.rel = 'noopener noreferrer';
    wa.setAttribute('data-action', 'stopPropagation');
    wa.title = 'Consultar WhatsApp';
    wa.setAttribute('aria-label', 'WhatsApp');
    wa.textContent = '💬';
    cta.appendChild(wa);
    info.appendChild(cta);

    const quoteBtn = document.createElement('button');
    quoteBtn.type = 'button';
    quoteBtn.className = 'btn-card-secondary';
    quoteBtn.setAttribute('data-quote-product', String(p.id));
    quoteBtn.setAttribute('data-action', 'openQuoteModal');
    quoteBtn.setAttribute('data-arg', String(p.id));
    quoteBtn.setAttribute('data-stop', '1');
    quoteBtn.textContent = 'Solicitar cotización';
    info.appendChild(quoteBtn);

    article.appendChild(imgWrap);
    article.appendChild(info);
    frag.appendChild(article);
  });

  target.appendChild(frag);
}


/** Fallback de imagen sin onerror= inline (CSP script-src) */
function bindImageFallbacks(root) {
  const scope = root || document;
  const fallback = (typeof DEFAULT_IMAGE !== 'undefined' && DEFAULT_IMAGE) ? DEFAULT_IMAGE : 'images/products/nfc-card.jpg';
  scope.querySelectorAll('img').forEach(img => {
    if (img.dataset.fallbackBound) return;
    img.dataset.fallbackBound = '1';
    img.addEventListener('error', function onImgErr() {
      img.removeEventListener('error', onImgErr);
      if (img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = '1';
      const custom = img.getAttribute('data-fallback');
      img.src = custom || fallback;
    });
  });
}
window.bindImageFallbacks = bindImageFallbacks;


// ============================================
// MODAL DETALLE
// ============================================
function openQuickView(productId) {
  const product = getProduct(productId);
  const modal = document.getElementById('productDetailModal');
  if (!product || !modal) return;
  currentProduct = product;
  addToRecentlyViewed(productId);

  // Clases para layout responsive: PC 2 columnas / móvil 1 columna
  modal.classList.add('pdp-modal-v2');
  modal.setAttribute('data-pdp', 'v2');
  const modalBox = modal.querySelector('.modal-product-detail') || modal.querySelector('.modal');
  if (modalBox) {
    modalBox.classList.add('pdp-modal-v2', 'modal-product-detail');
    modalBox.setAttribute('data-pdp', 'v2');
  }
  const content = modal.querySelector('.product-detail-content');
  if (content) {
    content.classList.add('pdp-v2');
    content.setAttribute('data-pdp', 'v2');
  }

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const img = document.getElementById('detailImage');
  const mainSrc = product.image || DEFAULT_IMAGE;
  if (img) { img.src = mainSrc; img.alt = product.name; }

  const gallery = modal.querySelector('.product-gallery');
  if (gallery) {
    gallery.classList.add('pdp-gallery');
    gallery.querySelector('.pdp-share-btn')?.remove();

    let thumbs = gallery.querySelector('.pdp-thumbs');
    if (!thumbs) {
      thumbs = document.createElement('div');
      thumbs.className = 'pdp-thumbs';
      gallery.insertBefore(thumbs, gallery.firstChild);
    }
    const sources = Array.isArray(product.images) && product.images.length
      ? product.images.slice(0, 4)
      : [mainSrc, mainSrc, mainSrc];
    thumbs.innerHTML = sources.map((src, i) =>
      `<button type="button" class="pdp-thumb${i === 0 ? ' active' : ''}" data-src="${src}">
        <img src="${src}" alt="">
      </button>`
    ).join('');
    try { bindImageFallbacks(gallery); } catch (_) {}
    thumbs.querySelectorAll('.pdp-thumb').forEach(btn => {
      btn.onclick = () => {
        thumbs.querySelectorAll('.pdp-thumb').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (img) img.src = btn.dataset.src || mainSrc;
      };
    });

    let discFloat = gallery.querySelector('.pdp-discount-float');
    if (!discFloat) {
      discFloat = document.createElement('span');
      discFloat.className = 'pdp-discount-float';
      gallery.appendChild(discFloat);
    }
    if (product.oldPrice && product.oldPrice > product.price) {
      const d = Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100);
      discFloat.textContent = `−${d}%`;
      discFloat.classList.remove('u-hidden'); discFloat.classList.add('u-flex');
    } else {
      discFloat.classList.add('u-hidden'); discFloat.classList.remove('u-flex');
    }
  }

  set('detailCategory', product.category || '');
  set('detailName', product.name);
  set('detailPrice', '');
  const priceEl = document.getElementById('detailPrice');
  if (priceEl) {
    priceEl.innerHTML = formatPriceHTML(product.price) + ' <small class="u-eda6c30d">c/u</small>';
  }

  const oldPriceEl = document.getElementById('detailOldPrice');
  const discountEl = document.getElementById('detailDiscount');
  if (product.oldPrice && oldPriceEl) {
    oldPriceEl.textContent = formatPrice(product.oldPrice);
    oldPriceEl.classList.remove('u-hidden');
    if (discountEl) discountEl.classList.add('u-hidden');
  } else {
    if (oldPriceEl) oldPriceEl.classList.add('u-hidden');
    if (discountEl) discountEl.classList.add('u-hidden');
  }

  // Desglose IGV (estilo Absolut 360)
  let igvBox = document.getElementById('detailIgvBox');
  const priceBlock = document.querySelector('#productDetailModal .price-detail');
  if (!igvBox && priceBlock) {
    igvBox = document.createElement('div');
    igvBox.id = 'detailIgvBox';
    igvBox.className = 'detail-igv-box';
    priceBlock.insertAdjacentElement('afterend', igvBox);
  }
  if (igvBox) {
    const base = Number(product.price) || 0;
    const igv = igvAmount(base);
    const total = priceWithIgv(base);
    igvBox.innerHTML = `
      <div>Unitario + IGV: <strong>${formatPrice(total)}</strong></div>
      <div>Subtotal sin IGV: <strong>${formatPrice(base)}</strong></div>
      <div>IGV 18%: <strong>${formatPrice(igv)}</strong></div>
      <div class="igv-total">Total con IGV: <strong>${formatPrice(total)}</strong></div>
    `;
  }

  const rating = Number(product.rating) || 4;
  set('detailStars', '★ ' + rating.toFixed(1));
  set('detailReviews', `(${product.reviews || 0} reseñas)`);
  set('detailDescription', (product.description || 'Sin descripción disponible').replace(/\n/g, '<br>'));
  const descEl = document.getElementById('detailDescription');
  if (descEl) descEl.innerHTML = (product.description || 'Sin descripción disponible').replace(/\n/g, '<br>');

  const info = modal.querySelector('.product-detail-info');
  if (info) {
    info.classList.add('pdp-info');
    let chips = info.querySelector('.pdp-feature-chips');
    if (!chips) {
      chips = document.createElement('div');
      chips.className = 'pdp-feature-chips';
      const priceBlock = info.querySelector('.price-detail');
      if (priceBlock) priceBlock.insertAdjacentElement('afterend', chips);
      else info.appendChild(chips);
    }
    const feats = (product.features && product.features.length)
      ? product.features.slice(0, 3)
      : ['Calidad premium', 'Envío rápido', 'Garantía'];
    chips.innerHTML = feats.map(f => `<span class="pdp-chip">${f}</span>`).join('');

    let variants = info.querySelector('.pdp-variants');
    if (!variants) {
      variants = document.createElement('div');
      variants.className = 'pdp-variants';
      const qty = info.querySelector('.quantity-selector');
      if (qty) qty.insertAdjacentElement('beforebegin', variants);
      else info.appendChild(variants);
    }
    const showSizes = /ropa|deportes/i.test(product.category || '');
    const colors = [
      { cls: 'swatch-oliva', n: 'Oliva' },
      { cls: 'swatch-negro', n: 'Negro' },
      { cls: 'swatch-rojo', n: 'Rojo' },
      { cls: 'swatch-blanco', n: 'Blanco' },
      { cls: 'swatch-azul', n: 'Azul' }
    ];
    variants.innerHTML = `
      <div class="pdp-variant-block">
        <div class="pdp-variant-label">Color</div>
        <div class="pdp-swatches" role="listbox" aria-label="Color">
          ${colors.map((col, i) => `
            <button type="button" class="pdp-swatch ${col.cls}${i === 0 ? ' active' : ''}"
              title="${col.n}" aria-label="${col.n}" data-color="${col.n}">
            </button>`).join('')}
        </div>
      </div>
      ${showSizes ? `<div class="pdp-variant-block">
        <div class="pdp-variant-label"><span>Talla</span><button type="button" class="pdp-size-guide" data-action="noop">Guía de tallas</button></div>
        <div class="pdp-sizes">
          ${['S','M','L','XL'].map((sz, i) => `<button type="button" class="pdp-size${i===1?' active':''}" data-size="${sz}">${sz}</button>`).join('')}
        </div>
      </div>` : ''}
    `;
    variants.querySelectorAll('.pdp-swatch').forEach(btn => {
      btn.onclick = () => {
        variants.querySelectorAll('.pdp-swatch').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      };
    });
    variants.querySelectorAll('.pdp-size').forEach(btn => {
      btn.onclick = () => {
        variants.querySelectorAll('.pdp-size').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      };
    });
    variants.querySelector('.pdp-size-guide')?.addEventListener('click', () => {
      showToast('Guía de tallas: S · M · L · XL');
    });
  }

  const featuresList = document.getElementById('detailFeatures');
  if (featuresList) {
    featuresList.innerHTML = (product.features && product.features.length)
      ? product.features.map(f => `<li>✓ ${f}</li>`).join('')
      : '<li class="u-a888f0f8">Sin características</li>';
  }

  const skuEl = document.getElementById('detailSku');
  if (skuEl) skuEl.textContent = product.sku || `SKU-${product.id}`;

  const stockEl = document.getElementById('detailStock');
  if (stockEl) {
    if (product.stock > 0) {
      stockEl.innerHTML = `<span class="stock-badge-status in-stock">● Disponible · ${product.stock} und.</span>
        <span class="ship-hint">Envíos Lima y provincia</span>`;
    } else {
      stockEl.innerHTML = `<span class="stock-badge-status out-stock">✗ Agotado</span>`;
    }
  }

  const qtyInput = document.getElementById('qtyInput');
  if (qtyInput) {
    qtyInput.value = 1;
    qtyInput.removeAttribute('readonly');
  }

  // Mostrar selector de cantidad (Absolut)
  const qtySel = document.querySelector('#productDetailModal .quantity-selector');
  if (qtySel) qtySel.classList.remove('u-hidden');

  const addBtn = document.getElementById('detailAddToCart');
  if (addBtn) {
    addBtn.classList.add('pdp-add-btn', 'abs-add-cart');
    addBtn.innerHTML = product.stock > 0 ? 'AGREGAR AL CARRITO' : 'AGOTADO';
    addBtn.disabled = !(product.stock > 0);
  }

  // Botones secundarios Absolut 360
  let absActions = document.getElementById('absDetailActions');
  const actionsDetail = document.querySelector('#productDetailModal .actions-detail');
  if (!absActions && actionsDetail) {
    absActions = document.createElement('div');
    absActions.id = 'absDetailActions';
    absActions.className = 'abs-detail-actions';
    actionsDetail.parentNode.insertBefore(absActions, actionsDetail);
  }
  if (absActions) {
    absActions.innerHTML = `
      <div class="abs-sec-btns">
        <button type="button" class="abs-sec" data-action="toggleFavorite" data-arg="${product.id}">GUARDAR EN DESEOS</button>
        <button type="button" class="abs-sec" data-action="toggleCompare" data-arg="${product.id}">COMPARAR</button>
        <button type="button" class="abs-sec" data-action="copyPageLink">COPIAR LINK</button>
      </div>
    `;
  }
  let absBuy = document.getElementById('absBuyNowRow');
  if (!absBuy && actionsDetail) {
    absBuy = document.createElement('div');
    absBuy.id = 'absBuyNowRow';
    absBuy.className = 'abs-buy-now-row';
    actionsDetail.insertAdjacentElement('afterend', absBuy);
  }
  if (absBuy) {
    absBuy.innerHTML = `
      <button type="button" class="btn-block abs-buy-now" ${product.stock <= 0 ? 'disabled' : ''} data-action="addToCartFromDetail" data-arg="${product.id}">COMPRAR AHORA</button>
      <p class="abs-buy-hint">Comprar ahora · te lleva al carrito para pagar con Yape / Plin / tarjeta.</p>
      <div class="abs-extra-btns">
        <a class="abs-wa" href="https://wa.me/51901345791?text=${encodeURIComponent('Hola Absolut 360, quiero consultar por: ' + (product.name||'') + ' — S/ ' + Number(product.price||0).toFixed(2))}" target="_blank" rel="noopener noreferrer" class="u-420fe5de">CONSULTAR POR WHATSAPP</a>
        <button type="button" class="abs-quote-btn" data-action="openQuoteModal" data-arg="${product.id}">SOLICITAR COTIZACIÓN</button>
        <button type="button" class="abs-continue" data-action="closeModalById" data-arg="productDetailModal">SEGUIR COMPRANDO</button>
      </div>
    `;
  }

  updateFavoriteButtons(product.id);
  const favBtn = document.getElementById('detailFavoriteBtn');
  if (favBtn) {
    favBtn.classList.add('pdp-fav-btn');
    favBtn.onclick = () => toggleFavorite(product.id);
  }

  const relatedGrid = document.getElementById('relatedProducts');
  if (relatedGrid) {
    const related = products.filter(p => p.category === product.category && p.id !== product.id).slice(0, 4);
    relatedGrid.innerHTML = related.length
      ? related.map(p => `
          <div class="related-card" data-action="openQuickView" data-arg="${p.id}">
            <img src="${p.image || DEFAULT_IMAGE}" alt="${p.name}">
            <div class="related-info"><h5>${p.name}</h5><span class="related-price">${formatPrice(p.price)}</span></div>
          </div>`).join('')
      : '<p class="u-017018ce">No hay relacionados</p>';
  }

  if (typeof switchTab === 'function') switchTab('description');
  openModal(modal);
  try { renderProductReviews(productId); } catch (e) { console.warn(e); }
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-button').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabName));
  document.querySelectorAll('.tab-content').forEach(c => c.classList.toggle('active', c.id === `tab-${tabName}`));
}

// ============================================
// FILTROS
// ============================================
function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getFilteredProducts() {
  const checkedCats = [...document.querySelectorAll('input[name="cat"]:checked')]
    .map(cb => normalizeText(cb.value));
  const minRaw = document.getElementById('minPrice')?.value;
  const maxRaw = document.getElementById('maxPrice')?.value;
  const minPrice = minRaw !== '' && minRaw != null ? parseFloat(minRaw) : 0;
  const maxPrice = maxRaw !== '' && maxRaw != null ? parseFloat(maxRaw) : Infinity;
  const checkedRatings = [...document.querySelectorAll('input[name="rating"]:checked')]
    .map(cb => parseFloat(cb.value))
    .filter(n => !isNaN(n));
  const minRating = checkedRatings.length ? Math.min(...checkedRatings) : 0;

  let filtered = products.filter(p => {
    const catNorm = normalizeText(p.category);
    const catMatch = checkedCats.length === 0 || checkedCats.includes(catNorm);
    const price = Number(p.price) || 0;
    const priceMatch = price >= (isNaN(minPrice) ? 0 : minPrice) &&
      price <= (isNaN(maxPrice) ? Infinity : maxPrice);
    const ratingMatch = (Number(p.rating) || 0) >= minRating;
    return catMatch && priceMatch && ratingMatch;
  });

  const sortValue = document.getElementById('sortSelect')?.value || '';
  if (sortValue === 'price-asc') filtered.sort((a, b) => (a.price || 0) - (b.price || 0));
  else if (sortValue === 'price-desc') filtered.sort((a, b) => (b.price || 0) - (a.price || 0));
  else if (sortValue === 'rating') filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else {
    // Por defecto: productos nuevos / recién agregados primero
    filtered.sort((a, b) => {
      const n = (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0);
      if (n !== 0) return n;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
  }
  return filtered;
}

function updateProducts() {
  const list = getFilteredProducts();
  if (document.getElementById('productsGrid')) renderProducts(list);
  // Actualizar contador en el encabezado si existe
  const header = document.querySelector('.products-header h1');
  if (header) {
    const total = products.length;
    const n = list.length;
    header.textContent = n === total
      ? '✨ Productos Destacados'
      : `✨ ${n} producto${n !== 1 ? 's' : ''} encontrado${n !== 1 ? 's' : ''}`;
  }
  updateFilterBadge();
}

function clearAllFilters() {
  document.querySelectorAll('input[name="cat"]').forEach(cb => { cb.checked = false; });
  document.querySelectorAll('input[name="rating"]').forEach(cb => { cb.checked = false; });
  const minEl = document.getElementById('minPrice');
  const maxEl = document.getElementById('maxPrice');
  if (minEl) minEl.value = '';
  if (maxEl) maxEl.value = '';
  const sortEl = document.getElementById('sortSelect');
  if (sortEl) sortEl.value = '';
  updateProducts();
  showToast('Filtros limpiados');
}

function updateFilterBadge() {
  const btn = document.getElementById('filterToggleBtn');
  if (!btn) return;
  const active =
    document.querySelectorAll('input[name="cat"]:checked').length +
    document.querySelectorAll('input[name="rating"]:checked').length +
    (document.getElementById('minPrice')?.value ? 1 : 0) +
    (document.getElementById('maxPrice')?.value ? 1 : 0);
  const sidebar = document.querySelector('.sidebar');
  const collapsed = sidebar?.classList.contains('filters-collapsed');
  if (collapsed) {
    btn.innerHTML = active > 0
      ? `🔍 Mostrar filtros (${active})`
      : '🔍 Mostrar filtros';
  } else {
    btn.innerHTML = active > 0
      ? `🔼 Ocultar filtros (${active})`
      : '🔼 Ocultar filtros';
  }
}

// ============================================
// DASHBOARD CLIENTE
// ============================================
function openClientDashboard() {
  if (!isClient()) {
    if (isAdmin()) { openAdminPanel(); return; }
    showToast('Inicia sesión como cliente', 'warning');
    openModal(document.getElementById('authModal'));
    return;
  }
  clientDashTab = 'overview';
  renderClientDashboard();
  openModal(document.getElementById('clientDashboard'));
}

function switchClientTab(tab) {
  clientDashTab = tab;
  document.querySelectorAll('.cd-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  renderClientDashboard();
}

function renderClientDashboard() {
  const body = document.getElementById('clientDashBody');
  if (!body || !currentUser) return;

  const myOrders = orders.filter(o => o.userId === currentUser.id);
  const totalSpent = myOrders.reduce((s, o) => s + o.total, 0);
  const favProducts = favorites.map(id => getProduct(id)).filter(Boolean);
  const recentProducts = recentlyViewed.map(id => getProduct(id)).filter(Boolean).slice(0, 6);

  // Sidebar stats always visible in header
  const headerStats = document.getElementById('clientDashStats');
  const points = getUserPoints();
  const level = getUserLevel(points);
  if (headerStats) {
    headerStats.innerHTML = `
      <div class="cd-stat"><span class="cd-stat-val">${myOrders.length}</span><span class="cd-stat-lbl">Pedidos</span></div>
      <div class="cd-stat"><span class="cd-stat-val">${formatPrice(totalSpent)}</span><span class="cd-stat-lbl">Gastado</span></div>
      <div class="cd-stat"><span class="cd-stat-val">${points}</span><span class="cd-stat-lbl">Puntos</span></div>
      <div class="cd-stat"><span class="cd-stat-val">${level.icon} ${level.name}</span><span class="cd-stat-lbl">Nivel</span></div>
    `;
  }

  if (clientDashTab === 'overview') {
    const nextLevel = LOYALTY.levels.find(l => l.min > points) || null;
    const progress = nextLevel
      ? Math.min(100, Math.round((points / nextLevel.min) * 100))
      : 100;
    const recs = getRecommendations(6);
    body.innerHTML = `
      <div class="cd-welcome">
        <h3>¡Hola, ${currentUser.name}! 👋</h3>
        <p>Bienvenido a tu panel de cliente</p>
      </div>

      <div class="loyalty-card">
        <div class="loyalty-header">
          <div class="loyalty-badge lvl-${(level.name || 'bronce').toLowerCase().replace(/\s/g,'')}">
            <span class="loyalty-icon">${level.icon}</span>
            <div>
              <strong>Nivel ${level.name}</strong>
              <small>${points} puntos</small>
            </div>
          </div>
          <div class="loyalty-benefits">
            ${level.discount > 0
              ? `<span class="loyalty-perk">🎁 ${Math.round(level.discount * 100)}% dto. en compras</span>`
              : `<span class="loyalty-perk">Sigue comprando para subir de nivel</span>`}
            <span class="loyalty-perk">⭐ 1 punto por cada S/ 1</span>
            <span class="loyalty-perk">💱 100 pts = S/ 1 dto.</span>
          </div>
        </div>
        <div class="loyalty-progress-wrap">
          <div class="loyalty-progress-bar"><div class="loyalty-progress-fill lvl-${level.name.toLowerCase().replace(/\s/g,'')} pct-${Math.min(100, Math.max(0, Math.round(progress / 5) * 5))}"></div></div>
          <div class="loyalty-progress-labels">
            <span>${points} pts</span>
            <span>${nextLevel ? `Siguiente: ${nextLevel.icon} ${nextLevel.name} (${nextLevel.min} pts)` : 'Nivel máximo ✨'}</span>
          </div>
        </div>
        <div class="loyalty-actions">
          <button class="btn-secondary btn-sm" data-action="switchClientTab" data-arg="loyalty">📱 Tarjeta LoyiCard</button>
          <button class="btn-primary btn-sm" data-action="openLoyiCardRegister">Obtener Wallet</button>
          <button class="btn-primary btn-sm" data-action="closeClientOpenCart" ${points < 100 ? 'disabled' : ''}>Canjear puntos en carrito</button>
        </div>
      </div>

      <div class="cd-grid">
        <div class="cd-card">
          <h4>📦 Últimos pedidos</h4>
          ${myOrders.length === 0
            ? '<p class="cd-empty">Aún no has realizado compras</p>'
            : myOrders.slice(0, 3).map(o => `
              <div class="cd-order-mini">
                <div><strong>${o.id}</strong><br><small>${new Date(o.date).toLocaleDateString('es')}</small></div>
                <div class="cd-order-total">${formatPrice(o.total)}</div>
              </div>`).join('')}
          ${myOrders.length > 0 ? '<button class="btn-secondary btn-sm" data-action="switchClientTab" data-arg="orders" class="u-002535c2">Ver todos</button>' : ''}
        </div>
        <div class="cd-card">
          <h4>❤️ Favoritos</h4>
          ${favProducts.length === 0
            ? '<p class="cd-empty">No tienes favoritos aún</p>'
            : `<div class="cd-mini-grid">${favProducts.slice(0, 4).map(p => `
              <div class="cd-mini-product" data-action="openQuickViewCloseClient" data-arg="${p.id}">
                <img src="${p.image}" alt="${p.name}">
                <span>${p.name.slice(0, 20)}</span>
              </div>`).join('')}</div>`}
        </div>
        <div class="cd-card">
          <h4>🎟️ Cupones disponibles</h4>
          <div class="cd-coupons">
            <div class="cd-coupon"><code>BIENVENIDO10</code> <span>10% desc.</span></div>
            <div class="cd-coupon"><code>AHORRA20</code> <span>20% (mín S/ 100)</span></div>
            <div class="cd-coupon"><code>ENVIOGRATIS</code> <span>S/ 5 desc.</span></div>
          </div>
        </div>
      </div>

      <section class="cd-recommendations">
        <h3>✨ Recomendado para ti</h3>
        <p class="cd-rec-sub">Basado en tus favoritos, vistas y productos mejor valorados</p>
        <div id="recommendationsGrid" class="products-grid cd-rec-grid">
          ${recs.length === 0
            ? '<p class="cd-empty">Explora la tienda para recibir recomendaciones personalizadas</p>'
            : recs.map(p => `
              <article class="product-card">
                <div class="product-image" data-action="openQuickViewCloseClient" data-arg="${p.id}">
                  <img src="${p.image || DEFAULT_IMAGE}" alt="${p.name}">
                  ${p.offer ? '<span class="badge-offer">OFERTA</span>' : ''}
                </div>
                <div class="product-info">
                  <span class="product-category">${p.category}</span>
                  <h3 class="product-name" class="u-0cf08eb5">${p.name}</h3>
                  <div class="rating"><span class="stars">${'★'.repeat(Math.round(p.rating || 0))}${'☆'.repeat(5 - Math.round(p.rating || 0))}</span></div>
                  <div class="price-row"><span class="price" class="u-bf83cf1c">${formatPrice(p.price)}</span></div>
                  <div class="product-actions">
                    <button class="btn-add-cart" data-action="addToCart" data-arg="${p.id}" ${!p.inStock ? 'disabled' : ''}>🛒 Agregar</button>
                  </div>
                </div>
              </article>`).join('')}
        </div>
      </section>`;
  } else if (clientDashTab === 'loyalty') {
    const nextLevel = LOYALTY.levels.find(l => l.min > points) || null;
    const progress = nextLevel
      ? Math.min(100, Math.round((points / nextLevel.min) * 100))
      : 100;
    const cardId = 'TT-' + String(currentUser.id).padStart(6, '0');
    const memberSince = (users.find(u => u.id === currentUser.id) || {}).createdAt || '—';
    const loyiQr = getLoyiCardQrUrl(140);
    const alreadyJoined = hasClickedLoyiCardRegister();
    // Sellos visuales (estilo LoyiCard): 1 sello cada 100 pts, meta 10
    const stampsEarned = Math.min(10, Math.floor(points / 100));
    const stampsHtml = Array.from({ length: 10 }, (_, i) =>
      `<span class="stamp-slot ${i < stampsEarned ? 'filled' : ''}">${i < stampsEarned ? '★' : (i + 1)}</span>`
    ).join('');

    body.innerHTML = `
      <h3 class="u-2937bfc9">📱 Tarjeta digital (LoyiCard)</h3>
      <p class="u-218db885">
        Guarda tu tarjeta en el <strong>Wallet del móvil</strong> (Apple / Google). Sin apps extra.
        ${alreadyJoined ? '<span class="u-afd76d03"> · Ya abriste el alta</span>' : ''}
      </p>

      <!-- CTA alta LoyiCard Nivel A -->
      <div class="loyicard-cta-banner">
        <div class="loyicard-cta-text">
          <strong>Obtén tu tarjeta digital oficial</strong>
          <span>Escanea el QR o pulsa el botón. Se abre el registro LoyiCard para guardar la tarjeta en tu móvil.</span>
        </div>
        <div class="loyicard-cta-actions">
          <a href="${getLoyiCardRegisterUrl()}" target="_blank" rel="noopener noreferrer" title="Escanear o tocar para abrir LoyiCard">
            <img class="loyicard-cta-qr" src="${loyiQr}" alt="QR alta LoyiCard" width="100" height="100" loading="lazy">
          </a>
          <div class="loyicard-cta-btns">
            <button type="button" class="btn-primary" data-action="openLoyiCardRegister">📱 Obtener tarjeta / Wallet</button>
            <a class="btn-secondary" href="${getLoyiCardRegisterUrl()}" target="_blank" rel="noopener noreferrer" class="u-1b5df07a">Abrir enlace LoyiCard</a>
          </div>
        </div>
      </div>

      <!-- Mockup visual: teléfono + tarjeta digital -->
      <div class="phone-mockup-wrap">
        <div class="phone-mockup" aria-label="Vista previa de tarjeta en el móvil">
          <div class="phone-notch"></div>
          <div class="phone-screen">
            <div class="phone-status">
              <span>12:32</span>
              <span class="phone-status-icons">●●● 📶 🔋</span>
            </div>
            <div class="phone-app-header">
              <span class="phone-app-title">Absolut 360 Club</span>
              <span class="phone-app-sub">Tarjeta digital</span>
            </div>
            <div class="loyicard-wallet phone-card lvl-${(level.name || 'bronce').toLowerCase().replace(/\s/g,'')}">
              <div class="loyicard-top">
                <div class="loyicard-brand">
                  <span class="loyicard-logo">🛒</span>
                  <div>
                    <strong>${LOYICARD.brandName}</strong>
                    <small>Powered by LoyiCard</small>
                  </div>
                </div>
                <span class="loyicard-tier">${level.icon} ${level.name}</span>
              </div>
              <div class="loyicard-body">
                <div class="loyicard-holder">
                  <span class="loyicard-label">Titular</span>
                  <strong>${currentUser.name || 'Cliente'}</strong>
                </div>
                <div class="loyicard-meta-row">
                  <div>
                    <span class="loyicard-label">Nº socio</span>
                    <strong class="loyicard-id">${cardId}</strong>
                  </div>
                  <div>
                    <span class="loyicard-label">Puntos</span>
                    <strong class="loyicard-points">${points}</strong>
                  </div>
                </div>
                <div class="loyicard-balance-row">
                  <div class="loyicard-balance-box">
                    <span class="loyicard-label">Canje disponible</span>
                    <strong>$${Math.floor(points / LOYALTY.redemptionRate)}</strong>
                  </div>
                  <div class="loyicard-balance-box">
                    <span class="loyicard-label">Nivel</span>
                    <strong>${level.name}</strong>
                  </div>
                </div>
                <div class="loyicard-stamps" title="1 sello cada 100 pts">
                  ${stampsHtml}
                </div>
                <p class="loyicard-stamps-hint">${stampsEarned}/10 sellos · 10 sellos = S/ 10 dto.</p>
              </div>
              <div class="loyicard-foot">
                <div class="loyicard-qr-wrap">
                  <a href="${getLoyiCardRegisterUrl()}" target="_blank" rel="noopener noreferrer">
                    <img class="loyicard-qr" src="${loyiQr}" alt="QR LoyiCard" width="80" height="80" loading="lazy">
                  </a>
                  <span>Escanear</span>
                </div>
                <div class="loyicard-foot-info">
                  <span>Desde ${memberSince}</span>
                  <span>${level.discount > 0 ? Math.round(level.discount * 100) + '% dto. nivel' : 'Suma puntos'}</span>
                  <button type="button" class="btn-secondary btn-sm loyicard-save-btn" data-action="openLoyiCardRegister">
                    Añadir al Wallet
                  </button>
                </div>
              </div>
            </div>
            <p class="phone-hint">Así se ve tu tarjeta en el móvil</p>
          </div>
          <div class="phone-home-bar"></div>
        </div>
        <div class="phone-mockup-side">
          <h4>📱 Tu tarjeta digital</h4>
          <p>Igual que en el video: puntos, nivel y QR en el celular. Guárdala en Apple Wallet o Google Wallet con LoyiCard.</p>
          <ul class="phone-benefits">
            <li>⭐ 1 punto por cada S/ 1</li>
            <li>💱 100 pts = S/ 1 de descuento</li>
            <li>🏆 Niveles Bronce → Diamante</li>
            <li>📲 QR para activar en el móvil</li>
          </ul>
          <button type="button" class="btn-primary btn-block" data-action="openLoyiCardRegister">
            ${alreadyJoined ? '✅ Abrir / renovar Wallet' : '📱 Obtener mi tarjeta'}
          </button>
          <a class="btn-secondary btn-block" href="${getLoyiCardRegisterUrl()}" target="_blank" rel="noopener noreferrer" class="u-c16f3bca">
            Abrir enlace LoyiCard
          </a>
        </div>
      </div>

      <div class="loyalty-card loyalty-card-lg" class="u-4a909ea7">
        <div class="loyalty-progress-wrap">
          <div class="loyalty-progress-bar"><div class="loyalty-progress-fill lvl-${level.name.toLowerCase().replace(/\s/g,'')} pct-${Math.min(100, Math.max(0, Math.round(progress / 5) * 5))}"></div></div>
          <div class="loyalty-progress-labels">
            <span>${points} pts</span>
            <span>${nextLevel ? `${nextLevel.min - points} pts para ${nextLevel.name}` : '¡Nivel máximo!'}</span>
          </div>
        </div>
        <div class="loyalty-redeem-box">
          <div>
            <strong>Canje disponible</strong>
            <p class="u-dea65d11">
              ${Math.floor(points / LOYALTY.redemptionRate) > 0
                ? `Puedes canjear hasta $${Math.floor(points / LOYALTY.redemptionRate)} en tu próxima compra`
                : 'Acumula al menos 100 puntos para canjear S/ 1'}
            </p>
          </div>
          <button class="btn-primary" data-action="closeClientOpenCart" ${points < 100 ? 'disabled' : ''}>
            💱 Canjear en carrito
          </button>
        </div>
      </div>

      <h4 class="u-75ee024b">Niveles del programa</h4>
      <div class="loyalty-levels">
        ${LOYALTY.levels.map(l => `
          <div class="loyalty-level-card lvl-${(l.name || '').toLowerCase().replace(/\s/g,'')} ${l.name === level.name ? 'current' : ''}">
            <div class="ll-icon">${l.icon}</div>
            <strong>${l.name}</strong>
            <small>Desde ${l.min} pts</small>
            <div class="ll-perk">${l.discount > 0 ? Math.round(l.discount * 100) + '% dto. extra' : 'Nivel inicial'}</div>
            ${l.name === level.name ? '<span class="ll-current">Tu nivel</span>' : ''}
          </div>`).join('')}
      </div>

      <div class="cd-card" class="u-3ae1f62a">
        <h4>Cómo funciona (estilo LoyiCard)</h4>
        <ul class="loyalty-howto">
          <li>📱 <strong>Tarjeta 100% digital</strong> en tu móvil — sin cartón ni apps extra</li>
          <li>🛒 Ganas <strong>1 punto por cada S/ 1</strong> en compras completadas</li>
          <li>★ Cada <strong>100 puntos = 1 sello</strong>; 10 sellos = S/ 10 de canje</li>
          <li>💱 También puedes canjear <strong>100 pts = S/ 1</strong> directo en el carrito</li>
          <li>🏆 Al subir de nivel obtienes descuento automático extra</li>
          <li>🎁 Al registrarte recibes <strong>50 puntos de bienvenida</strong></li>
        </ul>
      </div>`;
  } else if (clientDashTab === 'orders') {
    body.innerHTML = `
      <h3 class="u-8e86974b">📦 Mis Pedidos</h3>
      ${myOrders.length === 0
        ? '<div class="empty-state"><p class="u-caf2eddc">📭</p><p>No tienes pedidos todavía</p><button class="btn-primary" data-action="closeModalById" data-arg="clientDashboard" class="u-002535c2">Ir a comprar</button></div>'
        : myOrders.map(o => `
          <div class="cd-order-card">
            <div class="cd-order-header">
              <div>
                <strong>${o.id}</strong>
                <span class="cd-badge completed">Completado</span>
              </div>
              <div class="cd-order-date">${new Date(o.date).toLocaleString('es')}</div>
            </div>
            <div class="cd-order-items">
              ${o.items.map(it => `
                <div class="cd-order-item">
                  <img src="${it.image || DEFAULT_IMAGE}" alt="">
                  <div><strong>${it.name}</strong><br><small>${it.qty} × ${formatPrice(it.price)}</small></div>
                  <strong>${formatPrice(it.price * it.qty)}</strong>
                </div>`).join('')}
            </div>
            <div class="cd-order-footer">
              ${o.discount > 0 ? `<span>Descuento: -${formatPrice(o.discount)}</span>` : ''}
              <span class="status-pill ${orderStatusMeta(o.status).class}">${orderStatusMeta(o.status).label}</span>
              <strong>Total: ${formatPrice(o.total)}</strong>
              <div class="cd-order-actions" class="u-5c2af0fa">
                <a class="btn-secondary btn-sm" target="_blank" rel="noopener" href="${getWhatsAppOrderUrl(o)}" class="u-116e33d4">💬 WhatsApp</a>
                <a class="btn-ghost btn-sm" href="${getMailtoOrderUrl(o)}" class="u-116e33d4">✉️ Correo</a>
              </div>
            </div>
          </div>`).join('')}`;
  } else if (clientDashTab === 'favorites') {
    body.innerHTML = `
      <h3 class="u-8e86974b">❤️ Mis Favoritos</h3>
      ${favProducts.length === 0
        ? '<div class="empty-state"><p class="u-caf2eddc">🤍</p><p>No tienes favoritos</p></div>'
        : `<div class="products-grid" class="u-27eb22c5">${favProducts.map(p => `
          <article class="product-card">
            <div class="product-image" data-action="openQuickViewCloseClient" data-arg="${p.id}">
              <img src="${p.image}" alt="${p.name}">
            </div>
            <div class="product-info">
              <h3 class="product-name" class="u-0cf08eb5">${p.name}</h3>
              <div class="price-row"><span class="price" class="u-bf83cf1c">${formatPrice(p.price)}</span></div>
              <div class="product-actions">
                <button class="btn-add-cart" data-action="addToCart" data-arg="${p.id}" ${!p.inStock ? 'disabled' : ''}>🛒</button>
                <button class="btn-favorite active" data-action="toggleFavorite" data-arg="${p.id}">❤️</button>
              </div>
            </div>
          </article>`).join('')}</div>`}`;
  } else if (clientDashTab === 'profile') {
    body.innerHTML = `
      <h3 class="u-8e86974b">👤 Mi Perfil</h3>
      <form id="profileForm" class="cd-profile-form">
        <div class="form-grid">
          <div class="form-group">
            <label>Nombre</label>
            <input type="text" id="profName" value="${currentUser.name || ''}" required>
          </div>
          <div class="form-group">
            <label>Email</label>
            <input type="email" id="profEmail" value="${currentUser.email || ''}" disabled>
          </div>
          <div class="form-group">
            <label>Teléfono</label>
            <input type="tel" id="profPhone" value="${currentUser.phone || ''}" placeholder="Opcional">
          </div>
          <div class="form-group">
            <label>Dirección</label>
            <input type="text" id="profAddress" value="${currentUser.address || ''}" placeholder="Opcional">
          </div>
        </div>
        <div class="form-group">
          <label>Nueva contraseña (dejar vacío para no cambiar)</label>
          <input type="password" id="profPassword" placeholder="••••••••" minlength="6">
        </div>
        <button type="submit" class="btn-primary">💾 Guardar cambios</button>
      </form>`;
    document.getElementById('profileForm').onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('profName').value.trim();
      const phone = document.getElementById('profPhone').value.trim();
      const address = document.getElementById('profAddress').value.trim();
      const newPass = document.getElementById('profPassword').value;
      const idx = users.findIndex(u => u.id === currentUser.id);
      if (idx === -1) return;
      users[idx].name = name;
      users[idx].phone = phone;
      users[idx].address = address;
      if (newPass && newPass.length >= 6) users[idx].password = (typeof hashPassword === 'function' ? hashPassword(newPass) : newPass);
      saveUsers();
      currentUser.name = name;
      currentUser.phone = phone;
      currentUser.address = address;
      saveCurrentUser();
      updateAuthUI();
      showToast('✅ Perfil actualizado');
      renderClientDashboard();
    };
  }
}

// ============================================
// PANEL ADMIN
// ============================================
function openAdminPanel() {
  if (!isAdmin()) {
    showToast('Acceso solo para administradores', 'error');
    openModal(document.getElementById('authModal'));
    return;
  }
  window.location.href = 'admin.html';
}

function renderAdminDashboard() {
  const total = products.length;
  const inStock = products.filter(p => p.inStock && p.stock > 0).length;
  const outOfStock = products.filter(p => !p.inStock || p.stock === 0).length;
  const lowStock = products.filter(p => p.stock > 0 && p.stock <= 5).length;
  const totalValue = products.reduce((s, p) => s + (p.price * (p.stock || 0)), 0);
  const offers = products.filter(p => p.offer).length;
  const avgRating = products.length ? (products.reduce((s, p) => s + (p.rating || 0), 0) / products.length).toFixed(1) : 0;
  const totalStock = products.reduce((s, p) => s + (p.stock || 0), 0);
  const totalOrders = orders.length;
  const revenue = orders.filter(o => window.A360SalesAnalytics
    ? window.A360SalesAnalytics.isPaidOrder(o)
    : String(o.paymentStatus || o.payment_status || o.status || '').toLowerCase() === 'pagado'
  ).reduce((sum, order) => sum + (Number(order.total) || 0), 0);

  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('statTotal', total);
  set('statInStock', inStock);
  set('statOutOfStock', outOfStock);
  set('statLowStock', lowStock);
  set('statValue', formatPrice(totalValue));
  set('statOffers', offers);
  set('statAvgRating', avgRating);
  set('statTotalUnits', totalStock);
  set('statOrders', totalOrders);
  set('statRevenue', formatPrice(revenue));
  set('statUsers', users.filter(u => u.role === 'client').length);

  // Control del negocio: hoy, top producto, cotizaciones pendientes
  try {
    if (window.A360SalesAnalytics && typeof A360SalesAnalytics.buildSalesReport === 'function') {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      const report = A360SalesAnalytics.buildSalesReport(orders, products, { from: today, to: today, channel: 'all' });
      const todayRev = (report.dailySales && report.dailySales[0] && report.dailySales[0].revenue) || report.revenue || 0;
      set('statTodayRevenue', formatPrice(todayRev));
      const top = (report.bestSellers && report.bestSellers[0]) ? report.bestSellers[0].name : '—';
      const topEl = document.getElementById('statTopProduct');
      if (topEl) topEl.textContent = top.length > 22 ? top.slice(0, 20) + '…' : top;
    } else {
      set('statTodayRevenue', formatPrice(0));
    }
  } catch (_) {
    set('statTodayRevenue', formatPrice(0));
  }
  try {
    const qlist = (typeof quotes !== 'undefined' && Array.isArray(quotes)) ? quotes
      : JSON.parse(localStorage.getItem('quotes') || '[]');
    const pendingQ = qlist.filter(q => String(q.status || 'pendiente').toLowerCase() === 'pendiente').length;
    set('statPendingQuotes', pendingQ);
  } catch (_) { set('statPendingQuotes', 0); }

  renderCategoryChart();
  renderAdminAlerts();
  try { if (window.A360SalesAnalytics && A360SalesAnalytics.renderSalesAnalytics) A360SalesAnalytics.renderSalesAnalytics(); } catch (_) {}
}

function renderCategoryChart() {
  const chart = document.getElementById('categoryChart');
  if (!chart) return;
  const colors = ['#667eea', '#a855f7', '#22d3ee', '#f59e0b', '#10b981', '#f43f5e', '#8b5cf6', '#06b6d4'];
  const cats = {};
  products.forEach(p => {
    const c = p.category || 'Sin categoría';
    cats[c] = (cats[c] || 0) + 1;
  });
  const entries = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    chart.innerHTML = '<p class="u-a27dc6e5">Sin productos aún</p>';
    return;
  }
  const maxCount = Math.max(...entries.map(e => e[1]), 1);
  chart.innerHTML = entries.map(([cat, count], i) => {
    const pct = Math.max(8, (count / maxCount) * 100);
    const color = colors[i % colors.length];
    const short = cat.length > 18 ? cat.slice(0, 16) + '…' : cat;
    return `<div class="chart-item"><div class="chart-label" title="${cat}">${short}</div>
      <div class="chart-bar-container"><div class="chart-bar chart-c${i % 8} pct-${Math.min(100, Math.max(5, Math.round(pct / 5) * 5))}"><span class="chart-value">${count}</span></div></div></div>`;
  }).join('');
}

/** Ajuste rápido de stock desde la tabla del panel */
function adminAdjustStock(id, delta) {
  const p = getProduct(id);
  if (!p) return;
  const next = Math.max(0, (p.stock || 0) + delta);
  p.stock = next;
  p.inStock = next > 0;
  saveProducts();
  renderAdminDashboard();
  renderAdminTable();
  showToast(`📦 ${p.name}: stock ${next}`);
}

function renderAdminAlerts() {
  const alerts = document.getElementById('adminAlerts');
  if (!alerts) return;
  const low = products.filter(p => p.stock > 0 && p.stock <= 5);
  const out = products.filter(p => !p.inStock || p.stock === 0);
  let html = '';
  if (out.length) html += `<div class="alert alert-danger"><strong>⚠️ ${out.length} agotado(s)</strong><p>${out.map(p => p.name).join(', ')}</p></div>`;
  if (low.length) html += `<div class="alert alert-warning"><strong>⚡ ${low.length} stock bajo</strong><p>${low.map(p => `${p.name} (${p.stock})`).join(', ')}</p></div>`;
  if (!html) html = `<div class="alert alert-success"><strong>✓ Todo en orden</strong><p>Sin alertas</p></div>`;
  alerts.innerHTML = html;
}

function renderAdminTable() {
  const tbody = document.getElementById('adminTableBody');
  if (!tbody) return;
  const search = (document.getElementById('adminSearch')?.value || '').toLowerCase().trim();
  const catFilter = document.getElementById('adminFilterCategory')?.value || '';
  const stockFilter = document.getElementById('adminFilterStock')?.value || '';

  let filtered = products.filter(p => {
    const matchSearch = !search || p.name.toLowerCase().includes(search) || (p.sku || '').toLowerCase().includes(search);
    const matchCat = !catFilter || p.category === catFilter;
    let matchStock = true;
    if (stockFilter === 'in') matchStock = p.inStock && p.stock > 0;
    else if (stockFilter === 'out') matchStock = !p.inStock || p.stock === 0;
    else if (stockFilter === 'low') matchStock = p.stock > 0 && p.stock <= 5;
    else if (stockFilter === 'offer') matchStock = p.offer;
    return matchSearch && matchCat && matchStock;
  });

  const countEl = document.getElementById('adminProductCount');
  if (countEl) countEl.textContent = filtered.length + ' de ' + products.length + ' productos';

  tbody.innerHTML = filtered.length === 0
    ? `<tr><td colspan="7" class="u-7e124250">
        <div class="empty-admin" class="u-18d31f48">
          <div class="big">${products.length ? '🔎' : '📦'}</div>
          <h3>${products.length ? 'Sin resultados' : 'Sin productos'}</h3>
          <p>${products.length
            ? 'Ningún producto coincide con búsqueda o filtros.'
            : 'Agrega el primer producto al catálogo.'}</p>
          <div class="empty-actions">
            ${products.length
              ? `<button type="button" class="btn-secondary btn-sm" data-action="resetAdminFilters">Limpiar filtros</button>`
              : `<button type="button" class="btn-primary btn-sm" data-action="showProductModal">+ Nuevo producto</button>`}
          </div>
        </div>
      </td></tr>`
    : filtered.map(p => `
      <tr>
        <td><div class="product-cell"><img src="${p.image || DEFAULT_IMAGE}"><div><strong>${p.name}</strong><small>${p.sku || 'SKU-' + p.id}</small></div></div></td>
        <td><span class="tag">${p.category}</span></td>
        <td><strong>${formatPrice(p.price)}</strong>${p.oldPrice ? `<br><small class="old-price">${formatPrice(p.oldPrice)}</small>` : ''}</td>
        <td>
          <div class="stock-quick">
            <button type="button" class="stock-btn" data-action="adminAdjustStock" data-arg="${p.id}" data-arg2="-1" title="-1">−</button>
            <span class="stock-badge ${p.stock > 5 ? 'in-stock' : p.stock > 0 ? 'low-stock' : 'out-of-stock'}">${p.stock}</span>
            <button type="button" class="stock-btn" data-action="adminAdjustStock" data-arg="${p.id}" data-arg2="1" title="+1">+</button>
          </div>
        </td>
        <td>⭐ ${p.rating} <small>(${p.reviews})</small></td>
        <td><div class="admin-badges">
          ${p.offer ? '<span class="mini-badge offer">OFERTA</span>' : ''}
          ${p.isNew ? '<span class="mini-badge new">NUEVO</span>' : ''}
          ${p.inStock ? '<span class="mini-badge active">ACTIVO</span>' : '<span class="mini-badge inactive">INACTIVO</span>'}
        </div></td>
        <td><div class="action-btns actions">
          <button class="btn-icon edit" data-action="editProduct" data-arg="${p.id}" title="Editar">✏️</button>
          <button class="btn-icon duplicate" data-action="duplicateProduct" data-arg="${p.id}" title="Duplicar">📋</button>
          <button class="btn-icon delete" data-action="deleteProduct" data-arg="${p.id}" title="Eliminar">🗑️</button>
        </div></td>
      </tr>`).join('');
}

function duplicateProduct(id) {
  const p = getProduct(id);
  if (!p) return;
  const newId = Math.max(...products.map(x => x.id), 0) + 1;
  products.push({ ...structuredClone(p), id: newId, name: p.name + ' (Copia)', sku: (p.sku || 'SKU') + '-COPY' });
  saveProducts();
  renderAdminDashboard();
  renderAdminTable();
  showToast(`📋 Duplicado: ${p.name}`);
}

function exportProducts() {
  // Excel-compatible CSV (UTF-8 BOM) + JSON backup
  const headers = ['id','sku','name','category','price','oldPrice','stock','cost','margin','igv','rating','reviews','inStock','offer','isNew','description'];
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows = [headers.join(';')];
  (products || []).forEach(p => {
    rows.push(headers.map(h => esc(p[h])).join(';'));
  });
  const csv = '\uFEFF' + rows.join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `productos_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
  // también JSON
  const blobJ = new Blob([JSON.stringify(products, null, 2)], { type: 'application/json' });
  const aJ = document.createElement('a');
  aJ.href = URL.createObjectURL(blobJ);
  aJ.download = `productos_${new Date().toISOString().slice(0, 10)}.json`;
  setTimeout(() => { aJ.click(); URL.revokeObjectURL(aJ.href); }, 400);
  showToast('📥 Exportado Excel (CSV) + JSON');
}

function importProducts() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const imported = JSON.parse(ev.target.result);
        if (Array.isArray(imported) && confirm(`¿Importar ${imported.length} productos? Reemplazará los actuales.`)) {
          products = imported;
          saveProducts();
          renderAdminDashboard();
          renderAdminTable();
          showToast('✅ Importados');
        }
      } catch { showToast('Archivo inválido', 'error'); }
    };
    reader.readAsText(file);
  };
  input.click();
}

function resetProducts() {
  if (confirm('¿Restaurar productos por defecto? Se perderán los cambios.')) {
    products = structuredClone(defaultProducts);
    saveProducts();
    renderAdminDashboard();
    renderAdminTable();
    if (document.getElementById('productsGrid')) renderProducts(getFilteredProducts());
    showToast('✅ Restaurados');
  }
}

function formatSoles(n) {
  return 'S/ ' + (Number(n) || 0).toFixed(2);
}

function updateProductPricingUI() {
  const cost = parseFloat(document.getElementById('pCost')?.value) || 0;
  const margin = parseFloat(document.getElementById('pMargin')?.value) || 0;
  const price = parseFloat(document.getElementById('pPrice')?.value) || 0;
  const igvPct = parseFloat(document.getElementById('pIgv')?.value) || 0;

  // Precio sugerido = costo * (1 + margen/100)
  const suggested = cost > 0 ? cost * (1 + margin / 100) : 0;
  const estProfit = suggested - cost;
  const igvAmount = price * (igvPct / 100);
  const priceWithIgv = price + igvAmount;
  const realProfit = price - cost;

  const setTxt = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setTxt('pSuggested', formatSoles(suggested));
  setTxt('pEstProfit', formatSoles(estProfit));
  setTxt('pIgvAmount', formatSoles(igvAmount));
  setTxt('pPriceWithIgv', formatSoles(priceWithIgv));
  setTxt('pRealProfit', formatSoles(realProfit));
}

function initProductPricingControls() {
  ['pCost', 'pMargin', 'pPrice', 'pIgv'].forEach(id => {
    const el = document.getElementById(id);
    if (!el || el.dataset.pricingBound) return;
    el.dataset.pricingBound = '1';
    el.addEventListener('input', updateProductPricingUI);
    el.addEventListener('change', updateProductPricingUI);
  });
  const applyBtn = document.getElementById('pApplySuggested');
  if (applyBtn && !applyBtn.dataset.bound) {
    applyBtn.dataset.bound = '1';
    applyBtn.addEventListener('click', () => {
      const cost = parseFloat(document.getElementById('pCost')?.value) || 0;
      const margin = parseFloat(document.getElementById('pMargin')?.value) || 0;
      const suggested = cost > 0 ? cost * (1 + margin / 100) : 0;
      const priceEl = document.getElementById('pPrice');
      if (priceEl) {
        priceEl.value = suggested.toFixed(2);
        updateProductPricingUI();
        showToast('Precio sugerido aplicado');
      }
    });
  }
  updateProductPricingUI();
}

function editProduct(id) {
  const p = getProduct(id);
  if (!p) return;
  document.getElementById('productModalTitle').textContent = '✏️ Editar Producto';
  document.getElementById('productId').value = p.id;
  document.getElementById('pName').value = p.name;
  document.getElementById('pCategory').value = p.category;
  document.getElementById('pPrice').value = p.price;
  document.getElementById('pOldPrice').value = p.oldPrice || '';
  document.getElementById('pStock').value = p.stock || 0;
  document.getElementById('pRating').value = p.rating || 4;
  document.getElementById('pReviews').value = p.reviews || 0;
  document.getElementById('pSku').value = p.sku || '';
  document.getElementById('pDescription').value = p.description || '';
  document.getElementById('pFeatures').value = (p.features || []).join(', ');
  document.getElementById('pOffer').checked = !!p.offer;
  document.getElementById('pInStock').checked = p.inStock !== false;
  document.getElementById('pIsNew').checked = !!p.isNew;
  // Costeo / rentabilidad
  const costEl = document.getElementById('pCost');
  const marginEl = document.getElementById('pMargin');
  const igvEl = document.getElementById('pIgv');
  const delEl = document.getElementById('pDelivery');
  if (costEl) costEl.value = p.cost != null ? p.cost : 0;
  if (marginEl) marginEl.value = p.margin != null ? p.margin : 40;
  if (igvEl) igvEl.value = p.igv != null ? String(p.igv) : '18';
  if (delEl) delEl.value = p.delivery || 'gratis';
  const preview = document.getElementById('imagePreview');
  const placeholder = document.getElementById('previewPlaceholder');
  if (p.image && p.image !== DEFAULT_IMAGE) {
    preview.src = p.image;
    preview.classList.remove('u-hidden'); preview.classList.add('u-block');
    if (placeholder) placeholder.classList.add('u-hidden');
  } else {
    preview.src = '';
    preview.classList.add('u-hidden'); preview.classList.remove('u-block');
    if (placeholder) placeholder.classList.remove('u-hidden');
  }
  initProductPricingControls();
  updateProductPricingUI();
  openModal(document.getElementById('productModal'));
  setTimeout(() => {
    try {
      if (typeof ensureProductPreviewUI === 'function') ensureProductPreviewUI();
      if (typeof updateProductLivePreview === 'function') updateProductLivePreview();
    } catch (_) {}
  }, 80);
}

function deleteProduct(id) {
  const p = getProduct(id);
  if (!p || !confirm(`¿Eliminar "${p.name}"?`)) return;
  products = products.filter(x => x.id !== id);
  saveProducts();
  renderAdminDashboard();
  renderAdminTable();
  if (document.getElementById('productsGrid')) renderProducts(getFilteredProducts());
  showToast('🗑️ Eliminado');
}

// ============================================
// CHAT
// ============================================
const chatResponses = {
  greeting: ['¡Hola! 👋 Soy el asistente IA de Absolut 360. Pregúntame por productos, ofertas o cómo mejorar imágenes de productos.', '¡Bienvenido! Prueba: "mejorar calidad de imagen" o "imagen para lapiceros".'],
  thanks: ['¡De nada! 😊', '¡Para eso estoy!', '¡Cualquier otra cosa, avísame!'],
  bye: ['¡Hasta pronto! 👋', '¡Que tengas un buen día!'],
  fallback: ['Puedes preguntar por categorías, ofertas, stock, o por imágenes: "mejorar calidad de imagen", "imagen para taza".', 'Prueba: "¿qué ofertas hay?", "imagen para lapiceros" o "mejorar calidad de foto".']
};

function getChatReply(text) {
  const q = text.toLowerCase().trim();
  if (/hola|buenas|hey|hi|hello/.test(q)) return chatResponses.greeting[Math.floor(Math.random() * 2)];
  if (/gracias|thanks|thank/.test(q)) return chatResponses.thanks[Math.floor(Math.random() * 3)];
  if (/adios|chao|bye|hasta luego/.test(q)) return chatResponses.bye[Math.floor(Math.random() * 2)];
  if (/oferta|descuento|promo|barato/.test(q)) {
    const offers = products.filter(p => p.offer && p.inStock);
    if (!offers.length) return 'Ahora mismo no hay ofertas activas. ¡Vuelve pronto!';
    return `🔥 Ofertas actuales:\n${offers.map(p => `• ${p.name} — ${formatPrice(p.price)}${p.oldPrice ? ` (antes ${formatPrice(p.oldPrice)})` : ''}`).join('\n')}`;
  }
  if (/stock|disponible|hay/.test(q)) {
    const found = products.find(p => q.includes(p.name.toLowerCase().split(' ')[0]) || q.includes((p.sku || '').toLowerCase()));
    if (found) {
      if (found.stock <= 0) return `❌ "${found.name}" está agotado.`;
      if (found.stock <= 5) return `⚡ Solo quedan ${found.stock} unidades de "${found.name}".`;
      return `✅ "${found.name}" tiene ${found.stock} unidades en stock. Precio: ${formatPrice(found.price)}`;
    }
  }
  if (/recomienda|suger|mejor|popular|qué me/.test(q)) {
    let candidates = [...products].filter(p => p.inStock).sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (/electrónica|tecnología|gadget/.test(q)) candidates = candidates.filter(p => p.category === 'Electrónica');
    if (/ropa|camiseta|moda/.test(q)) candidates = candidates.filter(p => p.category === 'Ropa');
    if (/hogar|casa|lámpara|silla/.test(q)) candidates = candidates.filter(p => p.category === 'Hogar');
    if (/deporte|gym|correr|zapatilla/.test(q)) candidates = candidates.filter(p => p.category === 'Deportes');
    if (/auricular|audio|sonido/.test(q)) candidates = candidates.filter(p => /auricular/i.test(p.name));
    const top = candidates.slice(0, 3);
    if (!top.length) return 'No encontré productos que coincidan. Prueba con otra categoría.';
    return `✨ Te recomiendo:\n${top.map(p => `• ${p.name} — ${formatPrice(p.price)} ⭐${p.rating}`).join('\n')}`;
  }
  const match = products.find(p => q.includes(p.name.toLowerCase()) || p.name.toLowerCase().includes(q.split(' ').find(w => w.length > 4) || ''));
  if (match) {
    return `📦 ${match.name}\nPrecio: ${formatPrice(match.price)}\nStock: ${match.stock > 0 ? match.stock + ' uds.' : 'Agotado'}\n⭐ ${match.rating} (${match.reviews} reseñas)\n${match.description.slice(0, 120)}...`;
  }
  if (/categoría|categorias|qué venden|productos/.test(q)) {
    const counts = {};
    products.forEach(p => { counts[p.category] = (counts[p.category] || 0) + 1; });
    return `📂 Categorías:\n${Object.entries(counts).map(([c, n]) => `• ${c}: ${n} productos`).join('\n')}`;
  }
  if (/cupón|cupon|descuento código|código/.test(q)) {
    return `🎟️ Cupones disponibles:\n• BIENVENIDO10 → 10% de descuento\n• AHORRA20 → 20% (mín. S/ 100)\n• ENVIOGRATIS → S/ 5 de descuento (mín. S/ 30)`;
  }
  if (/envío|envio|entrega|shipping/.test(q)) return '📦 Envío gratis en compras mayores a S/ 50. Tiempo estimado: 3-5 días hábiles.';
  if (/devolución|devolver|garantía|garantia/.test(q)) return '🔄 Devoluciones gratuitas en 30 días. Garantía de 1 año en la mayoría de productos.';
  if (/login|sesión|cuenta|registr/.test(q)) return 'Puedes iniciar sesión o registrarte con el botón de arriba a la derecha.';

  // —— IA de imágenes: calidad, relación con producto, consejos ——
  if (/mejorar.*(imagen|foto|calidad)|calidad.*(imagen|foto)|upscale|nitidez|resoluci[oó]n|mejorar foto/.test(q)) {
    return `✨ <strong>Asistente IA · Mejora de imagen</strong><br><br>
1. <strong>Resolución:</strong> usa mínimo 1200×1200 px (cuadrado) para la tienda.<br>
2. <strong>Fondo:</strong> blanco o neutro; el producto debe ocupar ~70% del encuadre.<br>
3. <strong>Luz:</strong> luz natural difusa o softbox; evita sombras duras.<br>
4. <strong>Enfoque:</strong> nítido en el producto (no en el fondo).<br>
5. <strong>Formato:</strong> JPG optimizado &lt; 500 KB o WebP.<br><br>
💡 En el panel admin, al subir imágenes del producto, la galería las ordena y puedes marcar la principal.<br>
Escribe <em>"imagen para [nombre del producto]"</em> y te digo qué foto conviene.`;
  }

  if (/imagen.*(para|de|relacion)|foto.*(para|de|producto)|qu[eé] imagen|qu[eé] foto|relacionar.*(imagen|foto)/.test(q)) {
    // Detect product keywords
    const tips = [];
    if (/lapicer|bol[ií]grafo|pen/.test(q)) tips.push('✒️ <strong>Lapiceros:</strong> foto de varios lapiceros juntos (kit), ángulo superior, logo visible, fondo claro.');
    if (/taza|mug|cer[aá]mica/.test(q)) tips.push('☕ <strong>Tazas:</strong> taza blanca con logo, vapor opcional, vista 3/4, fondo claro.');
    if (/tomatodo|botella|bottle/.test(q)) tips.push('🍼 <strong>Tomatodos:</strong> botella de pie, tapa visible, marca al frente, fondo minimalista.');
    if (/lanyard|cord[oó]n|credencial/.test(q)) tips.push('🏷️ <strong>Lanyards:</strong> cordón extendido o en uso, logo legible, colores corporativos.');
    if (/cuaderno|notebook|libreta/.test(q)) tips.push('📓 <strong>Cuadernos:</strong> tapa con logo, apilados o abiertos, textura del papel.');
    if (/nfc|tarjeta|card|wowcard|anillo|ring/.test(q)) tips.push('💳 <strong>NFC / tarjetas:</strong> tarjeta cerca de un móvil, chip/logo visible, estilo premium.');
    if (/pack|networking/.test(q)) tips.push('📡 <strong>Packs:</strong> set completo en flat-lay (tarjeta + accesorios), branding Absolut 360.');
    if (!tips.length) {
      // try match product names
      const found = products.filter(p => q.includes((p.name||'').toLowerCase().slice(0, 12)) || q.includes((p.category||'').toLowerCase()));
      if (found.length) {
        return `🖼️ Para <strong>${found[0].name}</strong> (${found[0].category}): usa una foto real del producto, fondo limpio, buena luz y el logo legible. Relación imagen↔título: si el título dice "${found[0].name.split(' ')[0]}", la foto debe mostrar eso claramente.`;
      }
      return `🖼️ <strong>Relacionar imagen ↔ producto</strong><br>
• El título y la foto deben coincidir (ej. "Kit lapiceros" → muchos lapiceros).<br>
• Una imagen principal + 2–4 secundarias (detalle, uso, pack).<br>
• Pregúntame: <em>"imagen para lapiceros"</em> o <em>"mejorar calidad de foto"</em>.`;
    }
    return `🖼️ <strong>Guía de imagen por producto</strong><br><br>${tips.join('<br><br>')}<br><br>¿Quieres consejos de mejora de calidad? Escribe <em>"mejorar calidad de imagen"</em>.`;
  }

  if (/foto|imagen|galer[ií]a|subir imagen/.test(q)) {
    return `📷 Puedo ayudarte a:<br>
• <strong>Mejorar calidad</strong> → escribe "mejorar calidad de imagen"<br>
• <strong>Elegir foto según el producto</strong> → "imagen para taza" / "imagen para NFC"<br>
• En admin: sube hasta 6 imágenes por producto (máx 2MB c/u).`;
  }

  return chatResponses.fallback[Math.floor(Math.random() * 2)];
}

function initChat() {
  const toggle = document.getElementById('chatToggle');
  const box = document.getElementById('chatBox');
  const messages = document.getElementById('chatMessages');
  const input = document.getElementById('chatInput');
  const send = document.getElementById('chatSend');
  if (!toggle || !box) return;
  toggle.onclick = () => box.classList.toggle('open');
  function appendMsg(text, who = 'bot') {
    const div = document.createElement('div');
    div.className = `chat-msg ${who}`;
    div.innerHTML = text.replace(/\n/g, '<br>');
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
  }
  function handleSend() {
    const text = input.value.trim();
    if (!text) return;
    appendMsg(text, 'user');
    input.value = '';
    setTimeout(() => appendMsg(getChatReply(text), 'bot'), 400 + Math.random() * 400);
  }
  if (send) send.onclick = handleSend;
  if (input) input.onkeydown = e => { if (e.key === 'Enter') handleSend(); };
  if (messages && messages.children.length === 0) appendMsg(chatResponses.greeting[0], 'bot');
}

// ============================================
// PÁGINAS ESPECÍFICAS
// ============================================
function initOffersPage() {
  const grid = document.getElementById('offersGrid');
  const noOffers = document.getElementById('noOffers');
  if (!grid) return;
  const offers = products.filter(p => p.offer);
  if (offers.length === 0) {
    grid.innerHTML = '';
    if (noOffers) noOffers.classList.remove('u-hidden');
  } else {
    if (noOffers) noOffers.classList.add('u-hidden');
    renderProducts(offers, 'offersGrid');
  }
}

function initCatalogPage() {
  document.querySelectorAll('.category-card').forEach(card => {
    const cat = card.dataset.category;
    if (!cat) return;
    const count = products.filter(p => p.category.toLowerCase() === cat.toLowerCase()).length;
    const countEl = card.querySelector('.category-count');
    if (countEl) countEl.textContent = `${count} producto${count !== 1 ? 's' : ''}`;
    card.onclick = () => {
      sessionStorage.setItem('filterCategory', cat);
      window.location.href = 'app.html';
    };
  });
}

function initContactPage() {
  const form = document.getElementById('contactForm');
  if (form) {
    form.onsubmit = e => {
      e.preventDefault();
      if (typeof clearFormErrors === 'function') clearFormErrors(form);
      const fields = form.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], input:not([type]), textarea');
      const nameEl = form.querySelector('input[type="text"]') || fields[0];
      const emailEl = form.querySelector('input[type="email"]') || fields[1];
      const phoneEl = form.querySelector('input[type="tel"]');
      const msgEl = form.querySelector('textarea');
      let name = nameEl ? nameEl.value : '';
      let email = emailEl ? emailEl.value : '';
      let phone = phoneEl ? phoneEl.value : '';
      let message = msgEl ? msgEl.value : '';
      if (typeof Validators !== 'undefined') {
        const vn = Validators.name(name);
        const ve = Validators.email(email);
        const vm = Validators.text(message, { required: true, min: 10, max: 1500, label: 'Mensaje' });
        let bad = false;
        if (!vn.ok) { showFieldError(nameEl, vn.msg); bad = true; }
        if (!ve.ok) { showFieldError(emailEl, ve.msg); bad = true; }
        if (phone) {
          const vt = Validators.phonePE(phone);
          if (!vt.ok) { showFieldError(phoneEl, vt.msg); bad = true; }
          else phone = vt.value;
        }
        if (!vm.ok) { showFieldError(msgEl, vm.msg); bad = true; }
        if (bad) { showToast('Revisa los campos marcados', 'warning'); return; }
        name = vn.value; email = ve.value; message = vm.value;
      }
      const subject = 'Contacto web — ' + name;
      const body = 'Nombre: ' + name + '\nEmail: ' + email + '\nTel: ' + (phone || '—') + '\n\n' + message;
      let sent = false;
      try {
        if (typeof isEmailJSReady === 'function' && isEmailJSReady() && typeof sendGenericEmailJS === 'function') {
          sendGenericEmailJS({ subject: subject, message: body, client_name: name, order_id: 'CONTACT' });
          sent = true;
        }
      } catch (err) {}
      if (!sent) {
        const mail = 'mailto:' + ((typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.email) || '') +
          '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        window.location.href = mail;
      }
      const wa = (typeof STORE_CONTACT !== 'undefined' ? STORE_CONTACT.whatsapp : '').replace(/\D/g, '');
      if (wa) window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(body), '_blank');
      showToast(sent ? '📤 Mensaje enviado por EmailJS' : '📤 Se abrió correo/WhatsApp', 'success');
      form.reset();
    };
  }
  injectLoyiCardPublicBlock(document.querySelector('.contact-container') || document.querySelector('main'));
}

function injectLoyiCardPublicBlock(container) {
  if (!LOYICARD.enabled || !container || document.getElementById('loyicardPublicBlock')) return;
  const div = document.createElement('div');
  div.id = 'loyicardPublicBlock';
  div.className = 'loyicard-public-block';
  const qr = getLoyiCardQrUrl(140);
  const url = getLoyiCardRegisterUrl();
  div.innerHTML = `
    <h3>📱 Tarjeta digital Absolut 360</h3>
    <p>Escanea el QR o pulsa el botón para guardar tu tarjeta de fidelización en el Wallet del móvil. Powered by LoyiCard · Sin descargar apps.</p>
    <a href="${url}" target="_blank" rel="noopener noreferrer">
      <img src="${qr}" alt="QR tarjeta LoyiCard Absolut 360" width="140" height="140" loading="lazy">
    </a>
    <button type="button" class="btn-primary" data-action="openLoyiCardRegister">Obtener mi tarjeta digital</button>
  `;
  container.appendChild(div);
}

// ============================================
// TEMA
// ============================================
function initTheme() {
  const toggle = document.getElementById('themeToggle');
  if (!toggle) return;
  if (localStorage.getItem('theme') === 'dark') {
    document.body.classList.add('dark-mode');
    toggle.textContent = '☀️';
  }
  toggle.onclick = () => {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    toggle.textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  };
}

function initHeaderNav() {
  const toggle = document.getElementById('navToggle');
  const nav = document.getElementById('mainNav');
  let backdrop = document.getElementById('navBackdrop');
  if (!backdrop && document.body) {
    backdrop = document.createElement('div');
    backdrop.id = 'navBackdrop';
    backdrop.className = 'nav-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(backdrop, document.body.firstChild);
  }

  // Panel móvil en <body> (fuera del header) → ocupa toda la pantalla
  let panel = document.getElementById('mobileMenuPanel');
  if (!panel && nav && !document.body.classList.contains('admin-body')) {
    const iconMap = {
      'app.html': '🏠',
      'catalogo.html': '📂',
      'ofertas.html': '🔥',
      'contacto.html': '✉️'
    };
    panel = document.createElement('aside');
    panel.id = 'mobileMenuPanel';
    panel.className = 'mobile-menu-panel';
    panel.setAttribute('aria-hidden', 'true');
    panel.setAttribute('aria-label', 'Menú de navegación');

    const head = document.createElement('div');
    head.className = 'mobile-menu-head';
    head.innerHTML = `
      <h2 class="mobile-menu-title">Menú</h2>
      <button type="button" class="mobile-menu-close" aria-label="Cerrar menú">
        <span class="close-bars" aria-hidden="true"><span></span><span></span><span></span></span>
      </button>
    `;
    panel.appendChild(head);

    const list = document.createElement('div');
    list.className = 'mobile-menu-list';
    const links = nav.querySelectorAll('a[href]');
    if (links.length) {
      links.forEach(a => {
        const file = (a.getAttribute('href') || '').split('/').pop() || 'app.html';
        const item = document.createElement('a');
        item.href = a.getAttribute('href');
        item.className = 'mobile-menu-item' + (a.classList.contains('active') ? ' active' : '');
        item.innerHTML = `
          <span class="mobile-menu-icon" aria-hidden="true">${iconMap[file] || '•'}</span>
          <span class="mobile-menu-label">${(a.textContent || '').trim()}</span>
        `;
        list.appendChild(item);
      });
    } else {
      [
        { href: 'app.html', icon: '🏠', label: 'Inicio' },
        { href: 'catalogo.html', icon: '📂', label: 'Categorías' },
        { href: 'ofertas.html', icon: '🔥', label: 'Ofertas' },
        { href: 'contacto.html', icon: '✉️', label: 'Contacto' }
      ].forEach(d => {
        const item = document.createElement('a');
        item.href = d.href;
        item.className = 'mobile-menu-item';
        item.innerHTML = `<span class="mobile-menu-icon" aria-hidden="true">${d.icon}</span><span class="mobile-menu-label">${d.label}</span>`;
        list.appendChild(item);
      });
    }
    panel.appendChild(list);
    document.body.appendChild(panel);
  }

  function setNavOpen(open) {
    const isMobile = window.innerWidth <= 900;
    if (!isMobile) open = false;

    if (panel) {
      panel.classList.toggle('open', open);
      panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    if (nav) nav.classList.toggle('open', open);
    if (toggle) {
      toggle.classList.toggle('open', open);
      toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    }
    if (backdrop) {
      backdrop.classList.toggle('show', open);
      backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
    }
    document.body.classList.toggle('modal-open', !!(open && isMobile));
  }

  if (toggle) {
    toggle.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = panel ? panel.classList.contains('open') : !!(nav && nav.classList.contains('open'));
      setNavOpen(!isOpen);
    });
  }
  if (panel) {
    panel.querySelector('.mobile-menu-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      setNavOpen(false);
    });
    panel.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setNavOpen(false)));
  }
  if (nav) {
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setNavOpen(false)));
  }
  backdrop?.addEventListener('click', () => setNavOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setNavOpen(false);
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 900) setNavOpen(false);
  });
  document.addEventListener('click', (e) => {
    if (!panel || !panel.classList.contains('open')) return;
    if (panel.contains(e.target)) return;
    if (toggle && toggle.contains(e.target)) return;
    setNavOpen(false);
  });

  // Búsqueda expandible en móvil
  const searchBox = document.getElementById('searchBox');
  const searchBtn = document.getElementById('searchToggleBtn');
  const searchInput = document.getElementById('searchInput');
  if (searchBox && searchBtn && searchInput) {
    searchBtn.addEventListener('click', (e) => {
      if (window.innerWidth <= 640) {
        e.preventDefault();
        searchBox.classList.toggle('expanded');
        if (searchBox.classList.contains('expanded')) searchInput.focus();
        else searchInput.blur();
      } else if (searchInput.value.trim()) {
        searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        searchInput.focus();
      }
    });
    searchInput.addEventListener('blur', () => {
      setTimeout(() => {
        if (window.innerWidth <= 640 && !searchInput.value.trim()) {
          searchBox.classList.remove('expanded');
        }
      }, 180);
    });
  }

  // Botón carrito del header
  const headerCart = document.getElementById('cartBtn');
  if (headerCart && !headerCart.dataset.bound) {
    headerCart.dataset.bound = '1';
    headerCart.addEventListener('click', () => {
      renderCart();
      openModal(document.getElementById('cartModal'));
    });
  }
}

// ============================================
// EVENTOS GLOBALES + INIT
// ============================================
function setupGlobalEvents() {
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => closeModal(btn.closest('.modal-overlay')));
  });
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(overlay); });
  });

  function openCartModal() {
    try {
      if (typeof sanitizeCart === 'function') sanitizeCart();
      if (typeof updateCartUI === 'function') updateCartUI();
      if (typeof renderCart === 'function') renderCart();
      const m = document.getElementById('cartModal');
      if (m) {
        m.classList.add('show');
        m.classList.remove('u-hidden');
        document.body.classList.add('modal-open');
        if (typeof openModal === 'function') openModal(m);
        // re-bind after render
        if (typeof bindCartDomEvents === 'function') bindCartDomEvents();
      } else {
        console.warn('cartModal no encontrado en el DOM');
        if (typeof showToast === 'function') showToast('No se encontró el carrito en esta página', 'error');
      }
    } catch (e) {
      console.error('openCart', e);
      if (typeof showToast === 'function') showToast('Error al abrir el carrito', 'error');
    }
  }
  window.openCartModal = openCartModal;

  document.querySelectorAll('#cartFloating, #cartBtn, .cart-btn, .cart-floating').forEach(btn => {
    if (!btn) return;
    // Re-bind always for reliability (remove old flag if present)
    btn.dataset.cartBound = '1';
    btn.style.pointerEvents = 'auto';
    btn.style.cursor = 'pointer';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      try {
        openCartModal();
      } catch (err) {
        console.error('openCartModal', err);
        const m = document.getElementById('cartModal');
        if (m) { m.classList.add('show'); document.body.classList.add('modal-open'); }
      }
    });
  });

  const checkoutBtn = document.getElementById('checkoutBtn');
  if (checkoutBtn && !checkoutBtn.dataset.checkoutBound) {
    checkoutBtn.dataset.checkoutBound = '1';
    checkoutBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (typeof checkout === 'function') checkout();
      else if (typeof window.checkout === 'function') window.checkout();
    });
  }

  const qtyMinus = document.getElementById('qtyMinus');
  const qtyPlus = document.getElementById('qtyPlus');
  const qtyInput = document.getElementById('qtyInput');
  if (qtyMinus && qtyInput) qtyMinus.onclick = () => { if (+qtyInput.value > 1) qtyInput.value = +qtyInput.value - 1; };
  if (qtyPlus && qtyInput) qtyPlus.onclick = () => { if (+qtyInput.value < 10) qtyInput.value = +qtyInput.value + 1; };

  const detailAdd = document.getElementById('detailAddToCart');
  if (detailAdd) {
    detailAdd.onclick = () => {
      if (!currentProduct) return;
      const qty = parseInt(document.getElementById('qtyInput')?.value || 1);
      if (addToCart(currentProduct.id, qty)) closeModal(document.getElementById('productDetailModal'));
    };
  }

  // Auth forms
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', e => {
      e.preventDefault();
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const res = login(email, password);
      if (res.ok) {
        closeModal(document.getElementById('authModal'));
        showToast(`✅ Bienvenido, ${res.user.name}`);
        loginForm.reset();
        if (isAdmin()) {
          // Día 5: operador puede permanecer en la tienda
          showToast('Eres admin · usa el menú para ir al Panel o seguir en la tienda', 'success');
        } else {
          if (window.LoyiCardClient) {
            LoyiCardClient.ensureMemberForCurrentUser().finally(() => openClientDashboard());
          } else {
            openClientDashboard();
          }
        }
      } else {
        showToast(res.msg, 'error');
      }
    });
  }

  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const password = document.getElementById('regPassword').value;
      const phone = (document.getElementById('regPhone') || {}).value || '';
      const d = (document.getElementById('regDobD') || {}).value || '';
      const m = (document.getElementById('regDobM') || {}).value || '';
      const y = (document.getElementById('regDobY') || {}).value || '';
      const birth = (d && m && y) ? `${y.padStart(4,'0')}-${m.padStart(2,'0')}-${d.padStart(2,'0')}` : '';
      const terms = !!(document.getElementById('regTerms') || {}).checked;
      const newsletter = !!(document.getElementById('regNewsletter') || {}).checked;
      const res = register(name, email, password, {
        phone, birth, terms, newsletter, requireTerms: true
      });
      if (res.ok) {
        closeModal(document.getElementById('authModal'));
        showToast(`🎉 Cuenta creada. ¡Bienvenido, ${res.user.name}! Obtén tu tarjeta digital en 📱 Tarjeta`);
        registerForm.reset();
        openClientDashboard();
        setTimeout(() => {
          if (LOYICARD.enabled && !hasClickedLoyiCardRegister()) {
            switchClientTab('loyalty');
          }
        }, 400);
      } else {
        showToast(res.msg, 'error');
      }
    });
  }

  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.addEventListener('click', () => switchAuthTab(tab.dataset.tab));
  });

  // Legacy panel btn
  const adminBtn = document.getElementById('adminBtn');
  if (adminBtn) {
    adminBtn.addEventListener('click', e => {
      e.preventDefault();
      if (isAdmin()) openAdminPanel();
      else {
        openModal(document.getElementById('authModal'));
        showToast('Inicia sesión como administrador', 'warning');
      }
    });
  }

  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', logout);

  // Product form
  const imageInput = document.getElementById('imageInput');
  if (imageInput) {
    imageInput.setAttribute('multiple', 'multiple');
    imageInput.addEventListener('change', function () {
      handleProductImagesSelected(this.files);
      this.value = '';
    });
  }

  const addProductBtn = document.getElementById('addProductBtn');
  if (addProductBtn) {
    addProductBtn.addEventListener('click', () => {
      document.getElementById('productModalTitle').textContent = '➕ Nuevo Producto';
      document.getElementById('productForm').reset();
      document.getElementById('productId').value = '';
      productImages = [];
      if (typeof syncMainPreview === 'function') syncMainPreview();
      if (typeof renderImageGallery === 'function') renderImageGallery();
      document.getElementById('pInStock').checked = true;
      const marginEl = document.getElementById('pMargin');
      if (marginEl && !marginEl.value) marginEl.value = 40;
      const igvEl = document.getElementById('pIgv');
      if (igvEl) igvEl.value = '18';
      initProductPricingControls();
      updateProductPricingUI();
      openModal(document.getElementById('productModal'));
    });
  }

  const productForm = document.getElementById('productForm');
  if (productForm) {
    productForm.addEventListener('submit', e => {
      e.preventDefault();
      const id = document.getElementById('productId').value;
      const preview = document.getElementById('imagePreview');
      const featuresText = document.getElementById('pFeatures').value;
      const features = featuresText ? featuresText.split(',').map(f => f.trim()).filter(Boolean) : [];
      const data = {
        name: document.getElementById('pName').value.trim(),
        category: document.getElementById('pCategory').value,
        price: parseFloat(document.getElementById('pPrice').value),
        oldPrice: document.getElementById('pOldPrice').value ? parseFloat(document.getElementById('pOldPrice').value) : null,
        cost: document.getElementById('pCost') ? (parseFloat(document.getElementById('pCost').value) || 0) : 0,
        margin: document.getElementById('pMargin') ? (parseFloat(document.getElementById('pMargin').value) || 0) : 40,
        igv: document.getElementById('pIgv') ? (parseFloat(document.getElementById('pIgv').value) || 0) : 18,
        delivery: document.getElementById('pDelivery')?.value || 'gratis',
        stock: parseInt(document.getElementById('pStock').value) || 0,
        rating: parseFloat(document.getElementById('pRating').value) || 4,
        reviews: parseInt(document.getElementById('pReviews').value) || 0,
        sku: document.getElementById('pSku').value.trim() || `SKU-${Date.now()}`,
        description: document.getElementById('pDescription').value.trim(),
        features,
        offer: document.getElementById('pOffer').checked,
        inStock: document.getElementById('pInStock').checked,
        isNew: document.getElementById('pIsNew').checked,
        image: (productImages[0] && productImages[0].dataUrl) ? productImages[0].dataUrl : ((preview && !preview.classList.contains('u-hidden') && preview.src) ? preview.src : DEFAULT_IMAGE)
      };
      if (id) {
        const idx = products.findIndex(p => p.id === parseInt(id));
        if (idx !== -1) products[idx] = { ...products[idx], ...data };
        showToast('✅ Producto actualizado');
      } else {
        const newId = products.length ? Math.max(...products.map(p => p.id)) + 1 : 1;
        products.unshift({ id: newId, ...data, isNew: true }); // nuevos al frente
        showToast('✅ Producto agregado');
      }
      saveProducts();
      closeModal(document.getElementById('productModal'));
      renderAdminDashboard();
      renderAdminTable();
      if (document.getElementById('productsGrid')) renderProducts(getFilteredProducts());
    });
  }

  document.getElementById('adminSearch')?.addEventListener('input', renderAdminTable);
  document.getElementById('adminFilterCategory')?.addEventListener('change', renderAdminTable);
  document.getElementById('adminFilterStock')?.addEventListener('change', renderAdminTable);

  if (document.getElementById('productsGrid')) {
    const onFilterChange = () => updateProducts();
    document.querySelectorAll('input[name="cat"]').forEach(cb => {
      cb.addEventListener('change', onFilterChange);
      cb.addEventListener('click', onFilterChange); // mejor respuesta táctil en móvil
    });
    document.querySelectorAll('input[name="rating"]').forEach(cb => {
      cb.addEventListener('change', onFilterChange);
      cb.addEventListener('click', onFilterChange);
    });
    // Precio: actualizar al escribir y al salir del campo
    ['minPrice', 'maxPrice'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', onFilterChange);
      el.addEventListener('change', onFilterChange);
    });
    document.getElementById('sortSelect')?.addEventListener('change', onFilterChange);

    // Categoría guardada desde catalogo.html
    const savedCat = sessionStorage.getItem('filterCategory');
    if (savedCat) {
      sessionStorage.removeItem('filterCategory');
      const target = normalizeText(savedCat);
      const cb = [...document.querySelectorAll('input[name="cat"]')]
        .find(c => normalizeText(c.value) === target);
      if (cb) {
        cb.checked = true;
        // En móvil abrir filtros para que se vea la categoría activa
        const sidebar = document.querySelector('.sidebar');
        if (sidebar && window.innerWidth <= 768) {
          sidebar.classList.remove('filters-collapsed');
        }
      }
      updateProducts();
    }

    document.getElementById('searchInput')?.addEventListener('input', e => {
      const q = normalizeText(e.target.value);
      if (!q) { updateProducts(); return; }
      const filtered = products.filter(p =>
        normalizeText(p.name).includes(q) ||
        normalizeText(p.category).includes(q) ||
        normalizeText(p.sku).includes(q)
      );
      renderProducts(filtered);
      const header = document.querySelector('.products-header h1');
      if (header) header.textContent = `🔍 ${filtered.length} resultado${filtered.length !== 1 ? 's' : ''}`;
    });
  }

  document.getElementById('searchInput')?.addEventListener('input', e => {
    if (!document.getElementById('offersGrid')) return;
    const q = e.target.value.toLowerCase().trim();
    const offers = products.filter(p => p.offer);
    const filtered = q
      ? offers.filter(p => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      : offers;
    renderProducts(filtered, 'offersGrid');
  });
}

// ============================================
// ARRANQUE
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  try {
    if (typeof sanitizeCart === 'function') sanitizeCart();
    if (typeof updateCartUI === 'function') updateCartUI();
  } catch (e) { console.warn('cart init', e); }
});

document.addEventListener('DOMContentLoaded', () => {
  try { if (typeof restoreSession === 'function') restoreSession(); } catch (_) {}
  try { ensureSingleAdmin(); } catch (_) {}

  // Panel se inicializa en admin.js
  if (document.body.classList.contains('admin-body') || /admin\.html/i.test(location.pathname + location.href)) {
    return;
  }

  try { updateCartUI(); } catch (_) {}
  try { initTheme(); } catch (_) {}
  try { initHeaderNav(); } catch (_) {}
  try { updateAuthUI(); } catch (_) {}
  try { setupGlobalEvents(); } catch (e) { console.warn('setupGlobalEvents', e); }
  try { updateCompareBar(); } catch (_) {}
  try { initChat(); } catch (_) {}
  try { initStoreSurprise(); } catch (_) {}
  try { if (typeof ensureFloatingWhatsApp === 'function') ensureFloatingWhatsApp(); } catch (_) {}
  try { document.body.classList.add('page-ready'); } catch (_) {}

  const path = (window.location.pathname.split('/').pop() || 'app.html') + '';
  const href = (window.location.href || '').toLowerCase();

  try {
    if (path.includes('ofertas') || href.includes('ofertas.html')) {
      initOffersPage();
    } else if (path.includes('catalogo') || href.includes('catalogo.html')) {
      initCatalogPage();
    } else if (path.includes('contacto') || href.includes('contacto.html')) {
      initContactPage();
    } else if (path.includes('reclamaciones') || href.includes('reclamaciones.html')) {
      /* página estática de reclamaciones */
    } else {
      // app.html u home
      try { initAbsCategoryChips(); } catch (_) {}
      try { initAbsToolbar(); } catch (_) {}
      if (document.getElementById('productsGrid') && typeof renderProducts === 'function') {
        try { if (typeof showProductSkeletons === 'function') showProductSkeletons('productsGrid', 6); } catch (_) {}
        const _list = typeof getFilteredProducts === 'function' ? getFilteredProducts() : products;
        // pequeño delay visual para el skeleton (UX día 8-10)
        setTimeout(() => renderProducts(_list), 120);
      }
    }
  } catch (e) {
    console.error('page init', e);
  }

  // Si hay grid de productos en cualquier página, renderizar
  try {
    if (document.getElementById('productsGrid') && !document.querySelector('#productsGrid .product-card')) {
      renderProducts(typeof getFilteredProducts === 'function' ? getFilteredProducts() : products);
    }
    if (document.getElementById('offersGrid') && !document.querySelector('#offersGrid .product-card')) {
      if (typeof initOffersPage === 'function') initOffersPage();
    }
  } catch (_) {}
});

// Recuperación ante errores no críticos
window.addEventListener('error', function (ev) {
  console.warn('Error en página:', ev.message);
}, true);


// ============================================
// ELEMENTOS NOVEDOSOS DE LA TIENDA
// ============================================

function injectTrustBadges() {
  if (document.querySelector('.abs-trust-row')) return;
  const grid = document.getElementById('productsGrid');
  if (!grid || !grid.parentElement) return;
  const row = document.createElement('div');
  row.className = 'abs-trust-row';
  row.innerHTML = `
    <span class="abs-trust-chip">✓ Envíos a todo el Perú</span>
    <span class="abs-trust-chip">✓ Pago Yape / Plin</span>
    <span class="abs-trust-chip">✓ Cotización en 24h</span>
    <span class="abs-trust-chip">✓ LoyiCard puntos</span>
  `;
  grid.parentElement.insertBefore(row, grid);
}

function initStoreSurprise() {
  injectLiveTicker();
  try { injectTrustBadges(); } catch (_) {}
  injectAuroraHero();
  injectScrollReveal();
  injectMobileFilterToggle();
}

function injectMobileFilterToggle() {
  const sidebar = document.querySelector('.sidebar');
  if (!sidebar || document.getElementById('filterToggleBtn')) return;

  // Botón limpiar filtros (siempre visible en la barra lateral)
  if (!document.getElementById('clearFiltersBtn')) {
    const clearWrap = document.createElement('div');
    clearWrap.className = 'filter-actions';
    clearWrap.innerHTML = `
      <button type="button" class="btn-secondary filter-clear-btn" id="clearFiltersBtn">🗑️ Limpiar filtros</button>
    `;
    sidebar.appendChild(clearWrap);
    document.getElementById('clearFiltersBtn')?.addEventListener('click', clearAllFilters);
  }

  const btn = document.createElement('button');
  btn.id = 'filterToggleBtn';
  btn.className = 'filter-toggle-btn';
  btn.type = 'button';
  btn.innerHTML = '🔍 Mostrar filtros';
  btn.addEventListener('click', () => {
    sidebar.classList.toggle('filters-collapsed');
    updateFilterBadge();
  });
  // En móvil: filtros colapsados al inicio
  if (window.innerWidth <= 768) {
    sidebar.classList.add('filters-collapsed');
  }
  sidebar.insertBefore(btn, sidebar.firstChild);
  updateFilterBadge();
}

function injectLiveTicker() {
  if (document.getElementById('liveTicker') || document.getElementById('promoTicker')) return;
  const header = document.querySelector('.site-header');
  if (!header) return;

  const ticker = document.createElement('div');
  ticker.id = 'liveTicker';
  ticker.className = 'live-ticker';
  ticker.setAttribute('aria-label', 'Promoción de bienvenida');
  ticker.innerHTML = '<div class="ticker-track"><span class="ticker-item">Usa <strong>BIENVENIDO10</strong> para obtener 10% de descuento</span></div>';
  header.insertAdjacentElement('beforebegin', ticker);
}

function injectAuroraHero() {
  // Solo en páginas con hero
  const hero = document.querySelector('.hero-section');
  if (!hero || hero.querySelector('.aurora-layer')) return;
  const layer = document.createElement('div');
  layer.className = 'aurora-layer';
  layer.innerHTML = '<span></span><span></span><span></span>';
  hero.prepend(layer);

  // Contador animado de productos en hero si existe
  if (!hero.querySelector('.hero-stats')) {
    const stats = document.createElement('div');
    stats.className = 'hero-stats';
    const inStock = products.filter(p => p.inStock && p.stock > 0).length;
    const offers = products.filter(p => p.offer).length;
    stats.innerHTML = `
      <div class="hero-stat"><strong data-count="${products.length}">0</strong><span>Productos</span></div>
      <div class="hero-stat"><strong data-count="${inStock}">0</strong><span>Disponibles</span></div>
      <div class="hero-stat"><strong data-count="${offers}">0</strong><span>Ofertas</span></div>`;
    hero.appendChild(stats);
    animateCounters(stats);
  }
}

function animateCounters(root) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const target = parseInt(el.dataset.count, 10) || 0;
    const duration = 900;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = Math.round(target * eased);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}

function injectScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('revealed');
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.product-card, .category-card, .contact-card, .filter-section').forEach(el => {
    el.classList.add('reveal-on-scroll');
    observer.observe(el);
  });
}




// ============================================
// ABSOLUT 360 — chips de categoría + toolbar
// ============================================
let activeAbsCategory = '';

function initAbsCategoryChips() {
  // Chips de categoría desactivados (UI simplificada)
  const wrap = document.getElementById('categoryChips');
  if (wrap) { wrap.remove(); return; }
  return;
  const _disabled = document.getElementById('categoryChips');
  if (!wrap || typeof STORE_CATEGORIES === 'undefined') return;
  const cats = STORE_CATEGORIES;
  const priority = ['Todos','Página Web y Tienda','Marketing Digital IA','Branding Corporativo','Eventos y BTL','Consultoría Estratégica','Productos NFC','Tecnología NFC'];
  const ordered = [...priority.filter(c => cats.includes(c)), ...cats.filter(c => !priority.includes(c))];
  wrap.innerHTML = ordered.map((c, i) => {
    const val = c === 'Todos' ? '' : c;
    const active = (c === 'Todos' && !activeAbsCategory) || activeAbsCategory === c;
    const short = c === 'Página Web y Tienda' ? 'Web y Tienda'
      : c === 'Marketing Digital IA' ? 'Marketing IA'
      : c === 'Branding Corporativo' ? 'Branding'
      : c === 'Consultoría Estratégica' ? 'Consultoría'
      : c;
    return `<button type="button" class="cat-chip${active ? ' active' : ''}${i < 6 ? ' cat-service' : ''}" data-cat="${val}" title="${c}">${short}</button>`;
  }).join('');
  wrap.querySelectorAll('.cat-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      activeAbsCategory = btn.dataset.cat || '';
      wrap.querySelectorAll('.cat-chip').forEach(b => b.classList.toggle('active', b === btn));
      // sync sidebar checkboxes
      document.querySelectorAll('input[name="cat"]').forEach(cb => {
        cb.checked = activeAbsCategory
          ? normalizeText(cb.value) === normalizeText(activeAbsCategory)
          : false;
      });
      updateProducts();
    });
  });
}

function initAbsToolbar() {
  const filterBtn = document.getElementById('absFilterBtn');
  const clearBtn = document.getElementById('absClearBtn');
  const search = document.getElementById('absSearchInput');
  const sort = document.getElementById('absSort');
  const run = () => {
    const q = (search?.value || '').trim();
    const min = parseFloat(document.getElementById('absPriceMin')?.value || '');
    const max = parseFloat(document.getElementById('absPriceMax')?.value || '');
    if (document.getElementById('minPrice') && !isNaN(min)) document.getElementById('minPrice').value = min;
    if (document.getElementById('maxPrice') && !isNaN(max)) document.getElementById('maxPrice').value = max;
    if (document.getElementById('sortSelect') && sort) document.getElementById('sortSelect').value = sort.value;
    if (q && document.getElementById('searchInput')) {
      document.getElementById('searchInput').value = q;
      document.getElementById('searchInput').dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    updateProducts();
  };
  filterBtn?.addEventListener('click', run);
  clearBtn?.addEventListener('click', () => {
    activeAbsCategory = '';
    if (search) search.value = '';
    ['absPriceMin','absPriceMax','minPrice','maxPrice','searchInput'].forEach(id => {
      const el = document.getElementById(id); if (el) el.value = '';
    });
    document.querySelectorAll('input[name="cat"]').forEach(cb => cb.checked = false);
    initAbsCategoryChips();
    updateProducts();
  });
  sort?.addEventListener('change', run);
  search?.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
}

function ensureSingleAdmin() {
  const admins = users.filter(u => u.role === 'admin');
  if (admins.length <= 1) return;
  // Mantener solo el primero (el demo), el resto a client
  admins.slice(1).forEach(a => {
    const idx = users.findIndex(u => u.id === a.id);
    if (idx !== -1) users[idx].role = 'client';
  });
  saveUsers();
  if (currentUser && currentUser.role === 'admin') {
    const stillAdmin = users.find(u => u.id === currentUser.id && u.role === 'admin');
    if (!stillAdmin) {
      currentUser.role = 'client';
      saveCurrentUser();
    }
  }
}


// Floating WhatsApp + EmailJS init
function initEmailJS() {
  const cfg = getEmailJSConfig();
  if (!cfg.enabled) return;
  const boot = () => {
    try {
      const c = getEmailJSConfig();
      if (c.ready) emailjs.init({ publicKey: c.publicKey });
    } catch (e) { console.warn('EmailJS init', e); }
  };
  if (typeof emailjs !== 'undefined') {
    boot();
    return;
  }
  const s = document.createElement('script');
  s.src = 'js/vendor/email.min.js';
  s.async = true;
  s.onload = boot;
  document.head.appendChild(s);
}

document.addEventListener('DOMContentLoaded', () => {
  try { if (typeof ensureFloatingWhatsApp === 'function') { ensureFloatingWhatsApp(); setTimeout(ensureFloatingWhatsApp, 800); }
  try { if (typeof initEmailJSFromConfig === 'function') initEmailJSFromConfig(); } catch (_) {} } catch (_) {}
  try { checkAcceptQuoteFromUrl(); } catch (_) {}
  try { initEmailJS(); } catch (_) {}
});


function renderHomeTestimonials() {
  const el = document.getElementById('homeTestimonials');
  if (!el) return;
  let reviews = [];
  try {
    const all = JSON.parse(localStorage.getItem('productReviews') || '{}');
    Object.keys(all).forEach(pid => {
      (all[pid] || []).forEach(r => reviews.push({ ...r, productId: pid }));
    });
  } catch (_) {}
  // fallback demo if empty
  if (!reviews.length) {
    reviews = [
      { name: 'María G.', rating: 5, comment: 'Excelente calidad en las tarjetas NFC. Llegaron rápido y el diseño es premium.', productId: 2, date: new Date().toISOString() },
      { name: 'Carlos R.', rating: 5, comment: 'Muy buena atención y productos publicitarios de primer nivel. Recomendados.', productId: 1, date: new Date().toISOString() },
      { name: 'Andrea P.', rating: 4, comment: 'El pack networking nos ayudó en la feria. Volveremos a comprar.', productId: 1, date: new Date().toISOString() }
    ];
  }
  reviews.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  const top = reviews.slice(0, 6);
  el.innerHTML = top.map(r => {
    const n = Math.min(5, Math.max(1, Number(r.rating) || 5));
    const stars2 = '★'.repeat(n) + '☆'.repeat(5 - n);
    const prod = (typeof products !== 'undefined' ? products : []).find(p => String(p.id) === String(r.productId));
    return `<div class="testimonial-card">
      <div class="stars">${stars2}</div>
      <div class="t-comment">"${String(r.comment || '').replace(/"/g, '&quot;')}"</div>
      <div class="t-meta">
        <span class="t-name">${r.name || 'Cliente'}</span>
        <span>${prod ? prod.name.slice(0, 28) : 'Absolut 360'}</span>
      </div>
    </div>`;
  }).join('');
}


function updateHeaderFavCount() {
  const el = document.getElementById('headerFavCount');
  if (!el) return;
  const n = (favorites || []).length;
  el.textContent = n;
  el.classList.toggle('u-hidden', !(n > 0)); el.classList.toggle('u-inline-flex', n > 0);
}
function openFavoritesFromHeader() {
  if (!isLoggedIn()) {
    showToast('Inicia sesión para ver favoritos', 'warning');
    openModal(document.getElementById('authModal'));
    return;
  }
  openClientDashboard();
  setTimeout(() => { try { switchClientTab('favorites'); } catch (_) {} }, 200);
}
window.openFavoritesFromHeader = openFavoritesFromHeader;


/* WA-INIT */
document.addEventListener('DOMContentLoaded', function () {
  try {
    if (typeof ensureFloatingWhatsApp === 'function') ensureFloatingWhatsApp();
  } catch (e) { console.warn('WA float', e); }
});
window.addEventListener('load', function () {
  try {
    if (typeof ensureFloatingWhatsApp === 'function') ensureFloatingWhatsApp();
  } catch (e) {}
});


document.addEventListener('DOMContentLoaded', function () {
  try { bindImageFallbacks(document); } catch (_) {}
});

window.redeemPoints = typeof redeemPoints === 'function' ? redeemPoints : window.redeemPoints;
window.cancelPointsRedeem = typeof cancelPointsRedeem === 'function' ? cancelPointsRedeem : window.cancelPointsRedeem;
