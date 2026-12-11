/**
 * Absolut 360 — js/cart-checkout.js (Día 3–4)
 * Carrito, cupones, pago y confirmación de pedido
 * Requiere: config.js, state.js, auth helpers
 */
// ============================================
// CARRITO
// ============================================
function addToCart(productId, quantity = 1) {
  try {
    productId = Number(productId);
    quantity = Math.max(1, parseInt(quantity, 10) || 1);
    const product = (typeof getProduct === 'function')
      ? getProduct(productId)
      : (typeof products !== 'undefined' ? products.find(p => Number(p.id) === productId) : null);
    if (!product) {
      if (typeof showToast === 'function') showToast('Producto no encontrado', 'error');
      return false;
    }
    const stock = Number(product.stock);
    const available = (product.inStock !== false) && (isNaN(stock) || stock > 0);
    if (!available) {
      if (typeof showToast === 'function') showToast('Producto no disponible', 'error');
      return false;
    }
    if (!Array.isArray(cart)) cart = [];
    const existing = cart.find(i => Number(i.id) === productId);
    const currentQty = existing ? Number(existing.qty) || 0 : 0;
    const newQty = currentQty + quantity;
    if (!isNaN(stock) && stock > 0 && newQty > stock) {
      if (typeof showToast === 'function') showToast('Solo hay ' + stock + ' unidades disponibles', 'warning');
      return false;
    }
    if (existing) existing.qty = newQty;
    else cart.push({ id: productId, qty: quantity });
    if (typeof saveCart === 'function') saveCart();
    else {
      try { localStorage.setItem('cart', JSON.stringify(cart)); } catch (_) {}
      if (typeof updateCartUI === 'function') updateCartUI();
    }
    if (typeof updateCartUI === 'function') updateCartUI();
    if (typeof showToast === 'function') showToast('"' + product.name + '" agregado (' + quantity + ')', 'success');
    return true;
  } catch (err) {
    console.error('addToCart', err);
    if (typeof showToast === 'function') showToast('No se pudo agregar al carrito', 'error');
    return false;
  }
}
window.addToCart = addToCart;

function updateCartQty(productId, newQty) {
  productId = Number(productId);
  newQty = parseInt(newQty, 10);
  if (!Array.isArray(cart)) cart = [];
  if (!Number.isFinite(newQty) || newQty <= 0) {
    cart = cart.filter(i => Number(i.id) !== productId);
    saveCart();
    renderCart();
    return;
  }
  const product = typeof getProduct === 'function' ? getProduct(productId) : null;
  if (!product) {
    // Producto ya no existe: quitar del carrito
    cart = cart.filter(i => Number(i.id) !== productId);
    saveCart();
    renderCart();
    return;
  }
  const stock = Number(product.stock);
  if (Number.isFinite(stock) && stock > 0 && newQty > stock) {
    if (typeof showToast === 'function') showToast('Solo hay ' + stock + ' unidades', 'warning');
    newQty = stock;
  }
  const item = cart.find(i => Number(i.id) === productId);
  if (item) item.qty = newQty;
  else cart.push({ id: productId, qty: newQty });
  saveCart();
  renderCart();
}

function removeFromCart(productId) {
  cart = cart.filter(i => Number(i.id) !== Number(productId));
  saveCart();
  renderCart();
  showToast('Producto eliminado del carrito');
}

function clearCart() {
  cart = [];
  appliedCoupon = null;
  saveCart();
}


function updateCartUI() {
  let count = 0;
  try {
    if (typeof getCartCount === 'function') count = getCartCount();
    else if (Array.isArray(cart)) count = cart.reduce((s, i) => s + (Number(i.qty) || 0), 0);
  } catch (_) {}
  document.querySelectorAll('.cart-count, #cartCount, #cartCountFloat, #cartCountHeader').forEach(el => {
    if (el) el.textContent = String(count);
  });
  // Badge en carrito flotante
  const fab = document.getElementById('cartFloating');
  if (fab) {
    fab.classList.toggle('has-items', count > 0);
    fab.setAttribute('data-count', String(count));
  }
}
window.updateCartUI = updateCartUI;

function renderCart() {
  const cartItems = document.getElementById('cartItems');
  const cartTotalEl = document.getElementById('cartTotal');
  if (!cartItems) return;

  const modal = document.getElementById('cartModal');
  if (modal) modal.querySelector('.modal-cart')?.classList.add('cart-abs');

  if (!Array.isArray(cart)) cart = [];

  if (cart.length === 0) {
    cartItems.innerHTML = `<div class="empty-cart"><p class="empty-cart-icon">🛒</p><p>Tu carrito está vacío</p>
      <button type="button" class="btn-secondary" data-action="closeCartModal">Seguir comprando</button></div>`;
    if (cartTotalEl) cartTotalEl.textContent = 'S/ 0.00';
    const extra = document.getElementById('cartAbsExtra');
    if (extra) extra.innerHTML = '';
    const totalDiv = modal && modal.querySelector('.cart-total');
    if (totalDiv) totalDiv.style.display = '';
    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
      checkoutBtn.style.display = '';
      checkoutBtn.disabled = true;
      checkoutBtn.textContent = 'Carrito vacío';
    }
    return;
  }

  let subtotal = 0;
  const itemsHtml = cart.map(item => {
    const p = typeof getProduct === 'function' ? getProduct(item.id) : null;
    if (!p) return '';
    const qty = Number(item.qty) || 1;
    const lineTotal = Number(p.price || 0) * qty;
    subtotal += lineTotal;
    const maxStock = Math.max(1, Number(p.stock) || 99);
    const safeName = String(p.name || 'Producto').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `
      <div class="cart-item cart-abs-item" data-cart-id="${p.id}">
        <div class="cart-abs-item-main">
          <div>
            <h4>${safeName}</h4>
            <p class="cart-abs-unit">${formatPrice(p.price)} c/u</p>
          </div>
          <div class="cart-abs-item-actions">
            <input type="number" min="1" max="${maxStock}" value="${qty}" class="cart-abs-qty" data-cart-qty="${p.id}" inputmode="numeric">
            <span class="cart-abs-line">${formatPrice(lineTotal)}</span>
            <button type="button" class="cart-abs-remove" data-action="removeFromCart" data-arg="${p.id}">QUITAR</button>
          </div>
        </div>
      </div>`;
  }).join('');

  cartItems.innerHTML = `
    <div class="cart-abs-head"><span class="cart-abs-kicker">VOL. 360 — TIENDA</span><h2>TU CARRITO</h2></div>
    ${itemsHtml}
    <button type="button" class="cart-abs-clear" data-action="clearCartAndRender">VACIAR CARRITO</button>
  `;

  let discount = 0;
  if (appliedCoupon === 'POINTS_REDEEM') {
    discount = Math.min(window._pointsRedeemDiscount || 0, subtotal);
  } else if (appliedCoupon && typeof COUPONS !== 'undefined' && COUPONS[appliedCoupon]) {
    const c = COUPONS[appliedCoupon];
    discount = c.type === 'percent' ? subtotal * c.discount : c.discount;
  }
  let levelExtra = 0;
  if (typeof isClient === 'function' && isClient() && typeof getUserLevel === 'function' && typeof getUserPoints === 'function') {
    const lvl = getUserLevel(getUserPoints());
    if (lvl && lvl.discount > 0) levelExtra = (subtotal - discount) * lvl.discount;
  }
  const productsTotal = Math.max(0, subtotal - discount - levelExtra);

  let extra = document.getElementById('cartAbsExtra');
  if (!extra && modal) {
    extra = document.createElement('div');
    extra.id = 'cartAbsExtra';
    const totalDiv = modal.querySelector('.cart-total');
    if (totalDiv) {
      totalDiv.style.display = 'none';
      totalDiv.parentNode.insertBefore(extra, totalDiv);
    } else {
      modal.querySelector('.modal-cart')?.appendChild(extra);
    }
  }
  const checkoutBtn = document.getElementById('checkoutBtn');
  if (checkoutBtn) {
    checkoutBtn.disabled = false;
    checkoutBtn.textContent = '💳 Pagar · Yape / Plin / Tarjeta';
    checkoutBtn.style.display = extra ? 'none' : '';
  }

  if (extra) {
    const freeMin = (typeof FREE_SHIPPING_MIN !== 'undefined' ? FREE_SHIPPING_MIN : 50);
    const leftShip = Math.max(0, freeMin - productsTotal);
    const pctShip = Math.min(100, Math.round((productsTotal / freeMin) * 100));
    const shipHtml = leftShip <= 0
      ? `<div class="free-ship ok">🚚 ¡Envío gratis desbloqueado!</div>`
      : `<div class="free-ship"><div class="free-ship-text">Te faltan <strong>S/ ${leftShip.toFixed(2)}</strong> para envío gratis</div>
          <div class="free-ship-track"><div class="free-ship-fill" style="width:${pctShip}%"></div></div></div>`;
    const pts = (typeof getUserPoints === 'function' && typeof isClient === 'function' && isClient()) ? getUserPoints() : 0;
    const canRedeem = typeof isClient === 'function' && isClient() && pts >= 100;
    const shipLima = (typeof SHIPPING !== 'undefined' ? SHIPPING.lima : 15);
    const shipProv = (typeof SHIPPING !== 'undefined' ? SHIPPING.provincia : 25);
    const pointsHtml = (typeof isClient === 'function' && isClient()) ? `
      <div class="cart-points-box ${canRedeem ? 'can-redeem' : ''}">
        <div class="cart-points-head">
          <span>⭐ Tus puntos LoyiCard</span>
          <strong>${pts} pts</strong>
        </div>
        <p class="cart-points-hint">100 pts = S/ 10 de descuento · ${canRedeem ? 'Listo para canjear' : 'Sigue comprando para canjear'}</p>
        <button type="button" class="btn-block cart-points-btn" data-action="redeemPointsAndRender" ${canRedeem && appliedCoupon !== 'POINTS_REDEEM' ? '' : 'disabled'}>${appliedCoupon === 'POINTS_REDEEM' ? '✓ Puntos aplicados' : 'Canjear puntos en carrito'}</button>
        ${appliedCoupon === 'POINTS_REDEEM' ? '<button type="button" class="btn-ghost btn-sm" data-action="cancelPointsAndRender">Quitar canje</button>' : ''}
      </div>` : `<div class="cart-points-box guest"><p>Inicia sesión para acumular y canjear puntos LoyiCard</p></div>`;

    extra.innerHTML = `
      <div class="cart-abs-layout">
        <div class="cart-abs-summary">
          <h3>RESUMEN</h3>
          <div class="cart-sum-row"><span>Subtotal</span><span>${formatPrice(subtotal)}</span></div>
          ${discount > 0 ? `<div class="cart-sum-row discount"><span>Descuento</span><span>−${formatPrice(discount)}</span></div>` : ''}
          <div class="cart-sum-row"><span>Envío Lima</span><span>${formatPrice(shipLima)}</span></div>
          <div class="cart-sum-row"><span>Envío Provincia</span><span>${formatPrice(shipProv)}</span></div>
          <div class="cart-sum-row total"><span>Total productos</span><span class="cart-total-live">${formatPrice(productsTotal)}</span></div>
          <div class="free-ship-box">${shipHtml}</div>
          <p class="cart-ship-note">🚚 Envío gratis desde <strong>S/ ${freeMin}</strong>. En checkout eliges Lima o Provincia.</p>
          ${pointsHtml}
          <button type="button" class="btn-block cart-abs-pay" data-action="checkout">IR A PAGAR →</button>
          <button type="button" class="btn-block cart-abs-continue" data-action="closeCartModal">SEGUIR COMPRANDO</button>
          <p class="cart-pay-foot" id="cartPayFoot">Pago seguro · Yape / Plin / transferencia · Confirmación por WhatsApp</p>
          <div class="cart-pay-badges" id="cartPayBadges"></div>
        </div>
      </div>
      <div class="coupon-box cart-coupon-v2 u-mt-12">
        <input type="text" id="couponInput" placeholder="Cupón (ej. BIENVENIDO10)">
        <button type="button" class="btn-secondary" data-action="applyCoupon">Aplicar</button>
        <div id="couponMsg" class="coupon-msg"></div>
      </div>
    `;
  }
  if (cartTotalEl) {
    cartTotalEl.textContent = (typeof formatPrice === 'function' ? formatPrice(productsTotal) : ('S/ ' + productsTotal.toFixed(2)));
  }
  try { fillCartPayBadges(); } catch (_) {}
  try { bindCartDomEvents(); } catch (_) {}
}

/** Listeners sin onclick inline (compatible con CSP script-src 'self') */
function bindCartDomEvents() {
  const root = document.getElementById('cartModal') || document;

  // Cantidades
  root.querySelectorAll('[data-cart-qty]').forEach(inp => {
    if (inp.dataset.boundCartQty) return;
    inp.dataset.boundCartQty = '1';
    const handler = () => {
      const id = Number(inp.getAttribute('data-cart-qty'));
      const qty = parseInt(inp.value, 10) || 1;
      if (typeof updateCartQty === 'function') updateCartQty(id, qty);
    };
    inp.addEventListener('change', handler);
    inp.addEventListener('blur', handler);
  });

  // Botones del carrito (respaldo directo además de data-action)
  const pay = root.querySelector('.cart-abs-pay, #checkoutBtn, [data-action="checkout"]');
  if (pay && !pay.dataset.boundPay) {
    pay.dataset.boundPay = '1';
    pay.addEventListener('click', function (e) {
      e.preventDefault();
      if (typeof checkout === 'function') checkout();
    });
  }
  root.querySelectorAll('[data-action="clearCartAndRender"], .cart-abs-clear').forEach(btn => {
    if (btn.dataset.boundClear) return;
    btn.dataset.boundClear = '1';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (typeof clearCart === 'function') clearCart();
      if (typeof renderCart === 'function') renderCart();
    });
  });
  root.querySelectorAll('[data-action="removeFromCart"], .cart-abs-remove').forEach(btn => {
    if (btn.dataset.boundRemove) return;
    btn.dataset.boundRemove = '1';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      const id = Number(btn.getAttribute('data-arg') || btn.getAttribute('data-cart-id'));
      if (typeof removeFromCart === 'function') removeFromCart(id);
    });
  });
  root.querySelectorAll('[data-action="closeCartModal"], .cart-abs-continue').forEach(btn => {
    if (btn.dataset.boundClose) return;
    btn.dataset.boundClose = '1';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (typeof window.closeCartModal === 'function') window.closeCartModal();
      else {
        const m = document.getElementById('cartModal');
        if (m) m.classList.remove('show');
        document.body.classList.remove('modal-open');
      }
    });
  });
  root.querySelectorAll('[data-action="applyCoupon"]').forEach(btn => {
    if (btn.dataset.boundCoupon) return;
    btn.dataset.boundCoupon = '1';
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (typeof applyCoupon === 'function') applyCoupon();
    });
  });
}

function fillCartPayBadges() {
  const el = document.getElementById('cartPayBadges');
  if (!el) return;
  try { syncPaymentConfigFromCompany(); } catch (_) {}
  const en = PAYMENT_CONFIG._enabled || { yape: true, plin: true, card: true, transferencia: true };
  const chips = [];
  if (en.yape) chips.push('<span class="pay-chip yape">Yape</span>');
  if (en.plin) chips.push('<span class="pay-chip plin">Plin</span>');
  if (en.transferencia) chips.push('<span class="pay-chip bank">Transferencia</span>');
  if (en.card) chips.push('<span class="pay-chip card">Tarjeta</span>');
  el.innerHTML = chips.join('');
}


function applyCoupon() {
  const input = document.getElementById('couponInput');
  const msg = document.getElementById('couponMsg');
  if (!input) return;
  const code = input.value.trim().toUpperCase();
  const coupon = COUPONS[code];
  const subtotal = getCartTotal();
  if (!coupon) {
    if (msg) msg.textContent = 'Cupón inválido';
    appliedCoupon = null;
    renderCart();
    return;
  }
  if (subtotal < coupon.min) {
    if (msg) msg.textContent = `Mínimo de compra: ${formatPrice(coupon.min)}`;
    return;
  }
  appliedCoupon = code;
  if (msg) msg.textContent = `✓ Cupón aplicado: ${code}`;
  showToast(`🎉 Cupón ${code} aplicado`);
  renderCart();
}

// ============================================
// PAGO: YAPE / PLIN (QR) + TARJETA DE CRÉDITO
// + LOG DE ACTIVIDAD + IA IMÁGENES
// ============================================
const PAYMENT_CONFIG = {
  yape: { name: 'Yape', phone: '901 345 791', holder: 'Absolut 360 SAC', icon: '💜' },
  plin: { name: 'Plin', phone: '901 345 791', holder: 'Absolut 360 SAC', icon: '💙' },
  card: { name: 'Tarjeta', icon: '💳' }
};

/** Actualiza PAYMENT_CONFIG con datos de Empresa (admin) */
function syncPaymentConfigFromCompany() {
  try {
    if (typeof getCompany !== 'function') return;
    const c = getCompany();
    const pay = c.payments || {};
    const holder = c.legalName || c.name || 'Absolut 360';
    if (pay.yapeNumber) PAYMENT_CONFIG.yape.phone = pay.yapeNumber;
    if (pay.plinNumber) PAYMENT_CONFIG.plin.phone = pay.plinNumber;
    PAYMENT_CONFIG.yape.holder = holder;
    PAYMENT_CONFIG.plin.holder = holder;
    PAYMENT_CONFIG._enabled = {
      yape: pay.yape !== false,
      plin: pay.plin !== false,
      card: pay.tarjeta !== false,
      transferencia: !!pay.transferencia,
      bankName: pay.bankName || '',
      bankAccount: pay.bankAccount || ''
    };
  } catch (_) {}
}

let pendingPayment = null;
let activityLog = JSON.parse(localStorage.getItem('activityLog') || '[]');
let productImages = []; // imágenes organizadas del producto en edición

function saveActivityLog() {
  localStorage.setItem('activityLog', JSON.stringify(activityLog.slice(0, 100)));
}

function logActivity(type, msg, meta) {
  activityLog.unshift({
    id: Date.now(),
    type: type || 'info',
    text: msg,
    meta: meta || {},
    user: currentUser ? (currentUser.name || currentUser.email) : 'Sistema',
    role: currentUser ? currentUser.role : 'system',
    date: new Date().toISOString()
  });
  saveActivityLog();
}

function ensurePaymentModal() {
  const existing = document.getElementById('paymentModal');
  if (existing) {
    // Actualizar estructura si falta el marco QR responsive
    if (!existing.querySelector('.qr-frame') && existing.querySelector('#paymentQrImg')) {
      const img = existing.querySelector('#paymentQrImg');
      const frame = document.createElement('div');
      frame.className = 'qr-frame';
      img.parentNode.insertBefore(frame, img);
      frame.appendChild(img);
    }
    return;
  }
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'paymentModal';
  overlay.innerHTML = `
    <div class="modal modal-payment">
      <div class="payment-sheet-handle" aria-hidden="true"></div>
      <button class="modal-close" data-close aria-label="Cerrar">&times;</button>
      <div class="payment-header">
        <h2>Método de pago</h2>
        <p>Elige Yape, Plin o tarjeta · Pago seguro en soles (S/)</p>
      </div>
      <div class="payment-amount" id="paymentAmount">S/ 0.00</div>
      <div class="payment-methods">
        <button type="button" class="payment-method-btn" data-method="yape" data-action="selectPaymentMethod" data-arg="yape">
          <span class="pm-icon">💜</span>
          <span class="pm-name">Yape</span>
          <span class="pm-sub">QR desde el celular</span>
        </button>
        <button type="button" class="payment-method-btn" data-method="plin" data-action="selectPaymentMethod" data-arg="plin">
          <span class="pm-icon">💙</span>
          <span class="pm-name">Plin</span>
          <span class="pm-sub">QR desde el celular</span>
        </button>
        <button type="button" class="payment-method-btn" data-method="card" data-action="selectPaymentMethod" data-arg="card">
          <span class="pm-icon">💳</span>
          <span class="pm-name">Tarjeta</span>
          <span class="pm-sub">Crédito / Débito</span>
        </button>
      </div>
      <div class="payment-qr-panel" id="paymentQrPanel">
        <div class="qr-frame">
          <img class="qr-code" id="paymentQrImg" src="" alt="Código QR de pago">
        </div>
        <div class="qr-brand" id="paymentQrBrand">Yape</div>
        <div class="qr-phone" id="paymentQrPhone">901 345 791 · Absolut 360 S.A.C.</div>
        <p class="qr-hint" id="paymentQrHint">Abre Yape → Escanear QR y confirma el monto</p>
        <ul class="payment-steps">
          <li data-step="1">Abre Yape o Plin en tu celular</li>
          <li data-step="2">Toca escanear QR</li>
          <li data-step="3">Confirma el monto exacto</li>
          <li data-step="4">Pulsa «Ya pagué» — el equipo verificará el pago</li>
        </ul>
      </div>
      <div class="payment-card-panel" id="paymentCardPanel">
        <div class="card-visual" id="cardVisual">
          <div class="card-chip"></div>
          <div class="card-number-display" id="cardNumberDisplay">•••• •••• •••• ••••</div>
          <div class="card-meta-row">
            <span id="cardNameDisplay">NOMBRE DEL TITULAR</span>
            <span id="cardExpDisplay">MM/AA</span>
          </div>
        </div>
        <div class="card-form">
          <div class="form-group">
            <label>Número de tarjeta</label>
            <input type="text" id="cardNumber" maxlength="19" placeholder="ACCT-000015" autocomplete="cc-number">
          </div>
          <div class="form-group">
            <label>Nombre en la tarjeta</label>
            <input type="text" id="cardName" placeholder="Como aparece en la tarjeta" autocomplete="cc-name">
          </div>
          <div class="form-grid u-grid-2">
            <div class="form-group">
              <label>Vencimiento</label>
              <input type="text" id="cardExp" maxlength="5" placeholder="MM/AA" autocomplete="cc-exp">
            </div>
            <div class="form-group">
              <label>CVV</label>
              <input type="password" id="cardCvv" maxlength="4" placeholder="***" autocomplete="cc-csc">
            </div>
          </div>
        </div>
        <p class="payment-note">🔒 El pedido quedará como «pago por verificar» hasta la confirmación de la pasarela o del administrador. Configura Culqi o Mercado Pago en el servidor para cobro automático.</p>
      </div>
      <div class="payment-actions">
        <button type="button" class="btn-primary" id="confirmPaymentBtn" data-action="confirmPayment" disabled>
          ✅ Confirmar pago
        </button>
        <button type="button" class="btn-secondary" data-action="closePaymentModal">
          Cancelar
        </button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector('[data-close]')?.addEventListener('click', () => closeModal(overlay));
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(overlay); });

  // Live card preview
  const num = document.getElementById('cardNumber');
  const name = document.getElementById('cardName');
  const exp = document.getElementById('cardExp');
  if (num) {
    num.addEventListener('input', () => {
      let v = num.value.replace(/\D/g, '').slice(0, 16);
      num.value = v.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
      const d = document.getElementById('cardNumberDisplay');
      if (d) d.textContent = num.value || '•••• •••• •••• ••••';
    });
  }
  if (name) {
    name.addEventListener('input', () => {
      const d = document.getElementById('cardNameDisplay');
      if (d) d.textContent = (name.value || 'NOMBRE DEL TITULAR').toUpperCase();
    });
  }
  if (exp) {
    exp.addEventListener('input', () => {
      let v = exp.value.replace(/\D/g, '').slice(0, 4);
      if (v.length >= 3) v = v.slice(0, 2) + '/' + v.slice(2);
      exp.value = v;
      const d = document.getElementById('cardExpDisplay');
      if (d) d.textContent = v || 'MM/AA';
    });
  }
}

function buildPaymentQrData(method, amount) {
  const cfg = PAYMENT_CONFIG[method];
  return `Pago Absolut360|${cfg.name}|${cfg.phone}|Monto:${Number(amount).toFixed(2)}|Titular:${cfg.holder}`;
}

function selectPaymentMethod(method) {
  if (!PAYMENT_CONFIG[method] || !pendingPayment) return;
  document.querySelectorAll('.payment-method-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.method === method);
  });
  const qrPanel = document.getElementById('paymentQrPanel');
  const cardPanel = document.getElementById('paymentCardPanel');
  const confirmBtn = document.getElementById('confirmPaymentBtn');

  if (method === 'card') {
    if (qrPanel) qrPanel.classList.remove('show');
    if (cardPanel) cardPanel.classList.add('show');
    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.dataset.method = 'card';
      confirmBtn.textContent = '✅ Pagar con tarjeta';
    }
    return;
  }

  if (cardPanel) cardPanel.classList.remove('show');
  const cfg = PAYMENT_CONFIG[method];
  const img = document.getElementById('paymentQrImg');
  const brand = document.getElementById('paymentQrBrand');
  const phone = document.getElementById('paymentQrPhone');
  const hint = document.getElementById('paymentQrHint');
  const data = encodeURIComponent(buildPaymentQrData(method, pendingPayment.total));
  if (img) {
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=${data}`;
    img.alt = `QR ${cfg.name}`;
  }
  if (brand) brand.textContent = cfg.name;
  if (phone) phone.textContent = cfg.phone + ' · ' + cfg.holder;
  if (hint) {
    hint.textContent = method === 'yape'
      ? 'Abre Yape → Escanear QR y confirma el monto'
      : 'Abre Plin → Escanear QR y confirma el monto';
  }
  if (qrPanel) qrPanel.classList.add('show');
  if (confirmBtn) {
    confirmBtn.disabled = false;
    confirmBtn.dataset.method = method;
    confirmBtn.textContent = '✅ Ya pagué · Registrar pedido';
  }
}

function openPaymentModal(totals) {
  try { syncPaymentConfigFromCompany(); } catch (_) {}
  ensurePaymentModal();
  pendingPayment = totals;
  const amountEl = document.getElementById('paymentAmount');
  if (amountEl) amountEl.textContent = formatPrice(totals.total);
  document.querySelectorAll('.payment-method-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('paymentQrPanel')?.classList.remove('show');
  document.getElementById('paymentCardPanel')?.classList.remove('show');
  const confirmBtn = document.getElementById('confirmPaymentBtn');
  if (confirmBtn) {
    confirmBtn.disabled = true;
    delete confirmBtn.dataset.method;
  }
  closeModal(document.getElementById('cartModal'));
  openModal(document.getElementById('paymentModal'));
  selectPaymentMethod('yape');
}

function validateCardPayment() {
  const num = (document.getElementById('cardNumber')?.value || '').replace(/\s/g, '');
  const name = (document.getElementById('cardName')?.value || '').trim();
  const exp = (document.getElementById('cardExp')?.value || '').trim();
  const cvv = (document.getElementById('cardCvv')?.value || '').trim();
  if (num.length < 13 || num.length > 16) return 'Número de tarjeta inválido';
  if (name.length < 3) return 'Ingresa el nombre del titular';
  if (!/^\d{2}\/\d{2}$/.test(exp)) return 'Vencimiento inválido (MM/AA)';
  if (cvv.length < 3) return 'CVV inválido';
  return null;
}

function confirmPayment() {
  if (!pendingPayment || !isLoggedIn()) {
    showToast('No hay un pago pendiente', 'warning');
    return;
  }
  const method = document.getElementById('confirmPaymentBtn')?.dataset.method || 'yape';
  if (method === 'card') {
    const err = validateCardPayment();
    if (err) { showToast(err, 'error'); return; }
  }

  const { subtotal, discount, total, pointsUsed, orderItems } = pendingPayment;
  // El cliente solo declara el pago. Queda «por verificar» hasta que un admin
  // o la confirmación de la pasarela lo marque como pagado.
  const order = {
    id: 'ORD-' + Date.now().toString(36).toUpperCase(),
    userId: currentUser.id,
    userName: currentUser.name || '',
    userEmail: currentUser.email || '',
    userPhone: currentUser.phone || '',
    items: orderItems,
    subtotal,
    discount,
    total,
    coupon: appliedCoupon,
    paymentMethod: method,
    channel: 'web',
    sales_channel: 'web',
    status: 'pendiente',
    paymentStatus: 'por_verificar',
    seenByAdmin: false,
    date: new Date().toISOString()
  };
  orders.unshift(order);
  saveOrders();
  try {
    if (window.A360DbSync && typeof A360DbSync.pushOrder === 'function') {
      A360DbSync.pushOrder(order);
    }
  } catch (_) {}
  try { notifyNewOrder(order); } catch (e) { console.warn(e); }

  cart.forEach(item => {
    const p = getProduct(item.id);
    if (p) {
      p.stock = Math.max(0, p.stock - item.qty);
      if (p.stock === 0) p.inStock = false;
    }
  });
  saveProducts();

  if (pointsUsed > 0 && isClient()) {
    currentUser.points = Math.max(0, (currentUser.points || 0) - pointsUsed);
    currentUser.level = getUserLevel(currentUser.points).name;
    syncUserPoints();
  }
  window._pointsRedeemDiscount = 0;
  window._pointsRedeemCost = 0;

  const label = PAYMENT_CONFIG[method]?.name || method;
  logActivity('order', `Pedido ${order.id} declarado pagado con ${label} · pendiente de verificación · ${formatPrice(total)}`, { orderId: order.id, method, total });

  clearCart();
  pendingPayment = null;
  closeModal(document.getElementById('paymentModal'));
  showToast(`Pedido #${order.id} registrado. Pago con ${label} pendiente de verificación.`);
  if (document.getElementById('productsGrid')) renderProducts(getFilteredProducts());
  if (typeof renderClientDashboard === 'function' && isClient()) {
    try { renderClientDashboard(); } catch (_) {}
  }

  // Nivel C: fidelización vía backend/LoyiCard; si no hay API, puntos locales
  if (isClient() && total > 0) {
    if (window.LoyiCardClient) {
      LoyiCardClient.getStatus().then(st => {
        if (st && st.ok && (st.mode === 'mock' || st.mode === 'live')) {
          return LoyiCardClient.onOrderCompleted(order);
        }
        awardPoints(total);
        return null;
      }).then(() => {
        try { if (typeof renderClientDashboard === 'function') renderClientDashboard(); } catch (_) {}
      }).catch(() => {
        awardPoints(total);
      });
    } else {
      awardPoints(total);
    }
  }
}


function buildOrderSummaryText(order) {
  const user = users.find(u => u.id === order.userId) || {};
  const lines = [
    'Pedido ' + order.id,
    'Cliente: ' + (order.userName || user.name || '—'),
    'Email: ' + (order.userEmail || user.email || '—'),
    'Tel: ' + (order.userPhone || user.phone || '—'),
    'Fecha: ' + new Date(order.date).toLocaleString('es'),
    'Pago: ' + String(order.paymentMethod || '').toUpperCase(),
    'Estado: ' + (orderStatusMeta(order.status).label),
    '',
    'Productos:'
  ];
  (order.items || []).forEach(it => {
    lines.push('- ' + it.name + ' x' + it.qty + ' = ' + formatPrice(it.price * it.qty));
  });
  if (order.discount > 0) lines.push('Descuento: -' + formatPrice(order.discount));
  lines.push('TOTAL: ' + formatPrice(order.total));
  return lines.join('\\n');
}

function getWhatsAppOrderUrl(order) {
  const text = encodeURIComponent(buildOrderSummaryText(order));
  const phone = (STORE_CONTACT.whatsapp || '').replace(/\D/g, '');
  return 'https://wa.me/' + phone + '?text=' + text;
}

function getMailtoOrderUrl(order) {
  const subject = encodeURIComponent('Nuevo pedido confirmado ' + order.id + ' — ' + STORE_CONTACT.name);
  const body = encodeURIComponent(buildOrderSummaryText(order));
  return 'mailto:' + STORE_CONTACT.email + '?subject=' + subject + '&body=' + body;
}

function notifyNewOrder(order) {
  showToast('✅ Pedido ' + order.id + ' registrado', 'success');
  try { sendOrderEmailJS(order); } catch (_) {}
  // Correo del sistema (bandeja + mailto), estilo video
  try {
    const subject = 'Nuevo pedido confirmado ' + order.id;
    const body = buildOrderSummaryText(order);
    const d = dispatchSystemEmail({
      subject,
      body,
      to: STORE_CONTACT.email,
      type: 'nuevo_pedido',
      meta: { orderId: order.id, clientName: order.userName || order.customerName }
    });
    setTimeout(() => {
      if (typeof showEmailSentModal === 'function') {
        showEmailSentModal({
          title: 'Nuevo pedido — correo al área comercial',
          subject,
          body,
          to: STORE_CONTACT.email,
          mailto: d.mailto
        });
      }
    }, 400);
  } catch (e) { console.warn(e); }
  // Modal rápido de aviso (WhatsApp + correo)
  let overlay = document.getElementById('orderNotifyModal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'orderNotifyModal';
    overlay.className = 'modal-overlay show';
    overlay.innerHTML = `
      <div class="modal" style="max-width:420px;padding:24px">
        <button class="modal-close" type="button" aria-label="Cerrar">&times;</button>
        <h3 style="margin:0 0 8px">📦 Pedido confirmado</h3>
        <p id="orderNotifyId" style="color:var(--color-text-secondary);font-size:14px;margin:0 0 16px"></p>
        <p style="font-size:13px;margin:0 0 14px">Avisa a la empresa por WhatsApp o correo (se abre tu app):</p>
        <div style="display:flex;flex-direction:column;gap:10px">
          <a id="orderNotifyWa" class="btn-primary" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">💬 Enviar por WhatsApp</a>
          <a id="orderNotifyMail" class="btn-secondary" style="text-align:center;text-decoration:none">✉️ Abrir correo (mailto)</a>
          <button type="button" class="btn-ghost" id="orderNotifyClose">Seguir comprando</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('.modal-close').onclick = () => overlay.classList.remove('show');
    overlay.querySelector('#orderNotifyClose').onclick = () => overlay.classList.remove('show');
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.classList.remove('show'); });
  }
  overlay.classList.add('show');
  const idEl = document.getElementById('orderNotifyId');
  if (idEl) idEl.textContent = order.id + ' · ' + formatPrice(order.total);
  const wa = document.getElementById('orderNotifyWa');
  const mail = document.getElementById('orderNotifyMail');
  if (wa) wa.href = getWhatsAppOrderUrl(order);
  if (mail) mail.href = getMailtoOrderUrl(order);
}

function renderStarsInput(name, selected) {
  selected = selected || 5;
  return '<div class="review-stars-input" data-name="' + name + '">' +
    [1,2,3,4,5].map(n =>
      '<button type="button" class="star-btn' + (n <= selected ? ' on' : '') + '" data-v="' + n + '" aria-label="' + n + ' estrellas">★</button>'
    ).join('') +
    '<input type="hidden" name="' + name + '" value="' + selected + '">' +
    '</div>';
}

function renderProductReviews(productId) {
  const modal = document.getElementById('productDetailModal');
  if (!modal) return;
  let box = modal.querySelector('#productReviewsBox');
  if (!box) {
    const info = modal.querySelector('.product-detail-info') || modal.querySelector('.product-detail-content');
    if (!info) return;
    box = document.createElement('div');
    box.id = 'productReviewsBox';
    box.className = 'product-reviews-box';
    const tabs = info.querySelector('.product-tabs') || info.querySelector('.tabs-content');
    if (tabs) tabs.insertAdjacentElement('afterend', box);
    else info.appendChild(box);
  }
  const list = getProductReviews(productId);
  const st = getReviewStats(productId);
  const defaultName = (typeof currentUser !== 'undefined' && currentUser && currentUser.name) ? currentUser.name : '';

  box.innerHTML = `
    <div class="reviews-header">
      <h4>⭐ Opiniones de clientes</h4>
      <span class="reviews-summary">${st.count ? (st.avg + ' / 5 · ' + st.count + ' opiniones') : 'Sé el primero en opinar'}</span>
    </div>
    <form id="reviewForm" class="review-form">
      <div class="form-row-reviews">
        <input type="text" id="reviewName" placeholder="Tu nombre" value="${defaultName.replace(/"/g, '&quot;')}" required maxlength="60">
        ${renderStarsInput('reviewRating', 5)}
      </div>
      <textarea id="reviewComment" placeholder="¿Qué te pareció el producto?" rows="2" maxlength="500" required></textarea>
      <button type="submit" class="btn-primary btn-sm">Publicar opinión</button>
    </form>
    <div class="reviews-list">
      ${list.length === 0
        ? '<p class="reviews-empty">Aún no hay opiniones. ¡Comparte la tuya!</p>'
        : list.slice(0, 12).map(r => `
          <div class="review-item">
            <div class="review-item-top">
              <strong>${typeof escapeHtml==='function'?escapeHtml(r.name):String(r.name||'').replace(/</g,'&lt;')}</strong>
              <span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
            </div>
            <p>${typeof escapeHtml==='function'?escapeHtml(r.comment||''):(r.comment||'').replace(/</g,'&lt;')}</p>
            <small>${new Date(r.date).toLocaleDateString('es')}</small>
          </div>`).join('')}
    </div>`;

  // stars interaction
  box.querySelectorAll('.review-stars-input').forEach(wrap => {
    wrap.querySelectorAll('.star-btn').forEach(btn => {
      btn.onclick = () => {
        const v = Number(btn.dataset.v);
        wrap.querySelector('input').value = v;
        wrap.querySelectorAll('.star-btn').forEach(b => b.classList.toggle('on', Number(b.dataset.v) <= v));
      };
    });
  });

  const form = box.querySelector('#reviewForm');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('reviewName').value.trim();
      const rating = Number(box.querySelector('.review-stars-input input')?.value || 5);
      const comment = document.getElementById('reviewComment').value.trim();
      if (!name || !comment) {
        showToast('Completa nombre y comentario', 'warning');
        return;
      }
      const resRev = addProductReview(productId, { name, rating, comment });
      if (resRev && resRev.ok === false) { showToast(resRev.msg || 'No se pudo publicar', 'error'); return; }
      showToast('¡Gracias por tu opinión!', 'success');
      renderProductReviews(productId);
      // refresh rating labels
      const p = getProduct(productId);
      if (p) {
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
        set('detailStars', '★ ' + (Number(p.rating) || 0).toFixed(1));
        set('detailReviews', '(' + (p.reviews || 0) + ' reseñas)');
        if (typeof updateProducts === 'function') updateProducts();
        else if (typeof renderProducts === 'function') renderProducts();
      }
    };
  }
}


function checkout() {
  if (cart.length === 0) { showToast('El carrito está vacío', 'error'); return; }
  if (!isLoggedIn()) {
    showToast('Inicia sesión para completar la compra', 'warning');
    openModal(document.getElementById('authModal'));
    return;
  }

  let subtotal = getCartTotal();
  let discount = 0;
  let pointsUsed = 0;
  if (appliedCoupon === 'POINTS_REDEEM') {
    discount = Math.min(window._pointsRedeemDiscount || 0, subtotal);
    pointsUsed = window._pointsRedeemCost || (discount * LOYALTY.redemptionRate);
  } else if (appliedCoupon && COUPONS[appliedCoupon]) {
    const c = COUPONS[appliedCoupon];
    discount = c.type === 'percent' ? subtotal * c.discount : c.discount;
  }
  if (isClient()) {
    const lvl = getUserLevel(getUserPoints());
    if (lvl.discount > 0) discount += (subtotal - discount) * lvl.discount;
  }
  let shipping = (typeof SHIPPING !== 'undefined' ? SHIPPING.lima : 15);
  if (typeof FREE_SHIPPING_MIN !== 'undefined' && subtotal >= FREE_SHIPPING_MIN) shipping = 0;
  const total = Math.max(0, subtotal - discount + shipping);
  const orderItems = cart.map(item => {
    const p = getProduct(item.id);
    return { id: item.id, name: p?.name || 'Producto', price: p?.price || 0, qty: item.qty, image: p?.image };
  });
  openPaymentModal({ subtotal, discount, total, pointsUsed, orderItems, shipping });
}

// --- IA: reconocimiento / organización de imágenes ---
function analyzeImageColors(dataUrl) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 40;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < data.length; i += 16) {
          r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
        }
        r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n);
        const brightness = (r + g + b) / 3;
        let tone = 'neutro';
        if (r > g + 30 && r > b + 20) tone = 'cálido/rojo';
        else if (g > r + 20 && g > b + 20) tone = 'verde/natural';
        else if (b > r + 20 && b > g + 10) tone = 'frío/azul';
        else if (brightness > 200) tone = 'claro';
        else if (brightness < 60) tone = 'oscuro';

        // Heurística simple de categoría por color/tono
        let suggestedCat = 'Productos NFC';
        if (tone.includes('verde') || tone.includes('natural')) suggestedCat = 'Productos Publicitarios';
        if (tone.includes('rojo') || tone.includes('cálido')) suggestedCat = 'Cuadernos';
        if (tone.includes('azul') || tone.includes('frío')) suggestedCat = 'Tecnología NFC';

        resolve({
          avgColor: `rgb(${r},${g},${b})`,
          tone,
          suggestedCategory: suggestedCat,
          width: img.naturalWidth,
          height: img.naturalHeight,
          aspect: (img.naturalWidth / img.naturalHeight).toFixed(2)
        });
      } catch (e) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

function renderImageGallery() {
  const grid = document.getElementById('imageGalleryGrid');
  const aiBox = document.getElementById('imageAiInsights');
  if (!grid) return;
  if (!productImages.length) {
    grid.innerHTML = '<div class="img-gallery-empty">📷 Aún no hay imágenes. Sube una o varias para organizarlas.</div>';
    if (aiBox) aiBox.innerHTML = '';
    return;
  }
  grid.innerHTML = productImages.map((img, idx) => `
    <div class="img-gallery-item ${idx === 0 ? 'is-main' : ''}" data-idx="${idx}">
      <img src="${img.dataUrl}" alt="Imagen ${idx + 1}">
      <div class="img-gallery-badges">
        ${idx === 0 ? '<span class="badge-main">Principal</span>' : ''}
        ${img.analysis ? `<span class="badge-tone">${img.analysis.tone}</span>` : ''}
      </div>
      <div class="img-gallery-actions">
        ${idx !== 0 ? `<button type="button" title="Hacer principal" onclick="setMainProductImage(${idx})">⭐</button>` : ''}
        <button type="button" title="Eliminar" onclick="removeProductImage(${idx})">🗑️</button>
      </div>
    </div>
  `).join('');

  if (aiBox) {
    const main = productImages[0];
    if (main?.analysis) {
      aiBox.innerHTML = `
        <div class="ai-insight-card">
          <div class="ai-insight-title">✨ Análisis de imagen (IA local)</div>
          <div class="ai-insight-row"><span>Tono</span><strong>${main.analysis.tone}</strong></div>
          <div class="ai-insight-row"><span>Color medio</span>
            <span class="color-swatch" style="background:${main.analysis.avgColor}"></span>
          </div>
          <div class="ai-insight-row"><span>Tamaño</span><strong>${main.analysis.width}×${main.analysis.height}</strong></div>
          <div class="ai-insight-row"><span>Categoría sugerida</span>
            <button type="button" class="btn-ghost" style="padding:4px 10px;font-size:12px"
              onclick="applySuggestedCategory('${main.analysis.suggestedCategory}')">
              ${main.analysis.suggestedCategory}
            </button>
          </div>
        </div>`;
    } else {
      aiBox.innerHTML = '';
    }
  }
}

function setMainProductImage(idx) {
  if (idx <= 0 || idx >= productImages.length) return;
  const [item] = productImages.splice(idx, 1);
  productImages.unshift(item);
  syncMainPreview();
  renderImageGallery();
}

function removeProductImage(idx) {
  productImages.splice(idx, 1);
  syncMainPreview();
  renderImageGallery();
}

function applySuggestedCategory(cat) {
  const sel = document.getElementById('pCategory');
  if (sel && cat) {
    sel.value = cat;
    showToast(`Categoría aplicada: ${cat}`);
  }
}

function syncMainPreview() {
  const preview = document.getElementById('imagePreview');
  const placeholder = document.getElementById('previewPlaceholder');
  if (!preview) return;
  if (productImages[0]) {
    preview.src = productImages[0].dataUrl;
    preview.style.display = 'block';
    if (placeholder) placeholder.style.display = 'none';
  } else {
    preview.src = '';
    preview.style.display = 'none';
    if (placeholder) placeholder.style.display = 'block';
  }
}

async function handleProductImagesSelected(fileList) {
  const files = Array.from(fileList || []).filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  for (const file of files.slice(0, 6)) {
    if (file.size > 2 * 1024 * 1024) {
      showToast(`"${file.name}" supera 2MB`, 'warning');
      continue;
    }
    const dataUrl = await new Promise((res, rej) => {
      const reader = new FileReader();
      reader.onload = e => res(e.target.result);
      reader.onerror = rej;
      reader.readAsDataURL(file);
    });
    const analysis = await analyzeImageColors(dataUrl);
    productImages.push({
      name: file.name,
      dataUrl,
      analysis,
      size: file.size
    });
  }
  // Orden: principal primero, luego por resolución
  productImages.sort((a, b) => {
    const ra = (a.analysis?.width || 0) * (a.analysis?.height || 0);
    const rb = (b.analysis?.width || 0) * (b.analysis?.height || 0);
    return rb - ra;
  });
  syncMainPreview();
  renderImageGallery();
  showToast(`📷 ${files.length} imagen(es) analizadas y organizadas`);
}

window.setMainProductImage = setMainProductImage;
window.removeProductImage = removeProductImage;
window.applySuggestedCategory = applySuggestedCategory;
window.selectPaymentMethod = selectPaymentMethod;
window.confirmPayment = confirmPayment;
window.closePaymentModal = function () {
  const m = document.getElementById('paymentModal');
  if (typeof closeModal === 'function') closeModal(m);
  else if (m) m.classList.remove('show');
};





window.addToCart = window.addToCart || addToCart;
window.updateCartQty = updateCartQty;
window.removeFromCart = removeFromCart;
window.clearCart = clearCart;
window.renderCart = renderCart;
window.updateCartUI = updateCartUI;
window.checkout = typeof checkout === 'function' ? checkout : window.checkout;
window.closeCartModal = function () {
  const m = document.getElementById('cartModal');
  if (typeof closeModal === 'function') closeModal(m);
  else if (m) m.classList.remove('show');
};
window.clearCartAndRender = function () {
  clearCart();
  renderCart();
};
window.redeemPointsAndRender = function () {
  if (typeof redeemPoints === 'function') redeemPoints();
  renderCart();
};
window.cancelPointsAndRender = function () {
  if (typeof cancelPointsRedeem === 'function') cancelPointsRedeem();
  else { appliedCoupon = null; window._pointsRedeemDiscount = 0; window._pointsRedeemCost = 0; }
  renderCart();
};
window.bindCartDomEvents = bindCartDomEvents;
window.applyCoupon = applyCoupon;




window.openCartModal = window.openCartModal || function () {
  try {
    if (typeof renderCart === 'function') renderCart();
    var m = document.getElementById('cartModal');
    if (m) { m.classList.add('show'); document.body.classList.add('modal-open'); }
    if (typeof bindCartDomEvents === 'function') bindCartDomEvents();
  } catch (e) { console.error(e); }
};
