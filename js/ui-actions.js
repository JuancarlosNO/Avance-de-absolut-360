/**
 * Enlace de acciones UI sin onclick inline (compatible con CSP script-src 'self').
 * Uso: data-action="nombreFuncion" data-arg="arg1" data-arg2="arg2"
 */
(function () {
  'use strict';

  function callGlobal(name, args) {
    var fn = window[name];
    if (typeof fn === 'function') {
      return fn.apply(window, args);
    }
    // nested optional: openFavoritesFromHeader etc.
    console.warn('[ui-actions] función no encontrada:', name);
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    if (el.disabled) return;
    var action = el.getAttribute('data-action');
    if (!action) return;

    if (action === 'prevent-toast') {
      e.preventDefault();
      var msg = el.getAttribute('data-arg') || '';
      if (typeof showToast === 'function') showToast(msg);
      return;
    }
    if (action === 'prevent-chat') {
      e.preventDefault();
      var chatBtn = document.getElementById('chatToggle');
      if (chatBtn) chatBtn.click();
      return;
    }

    if (el.getAttribute('data-stop') === '1') e.stopPropagation();
    e.preventDefault();
    var args = [];
    if (el.hasAttribute('data-arg')) args.push(el.getAttribute('data-arg'));
    if (el.hasAttribute('data-arg2')) args.push(el.getAttribute('data-arg2'));
    // numeric-ish
    args = args.map(function (a) {
      if (a === 'true') return true;
      if (a === 'false') return false;
      if (a !== '' && !isNaN(Number(a)) && String(Number(a)) === a) return Number(a);
      return a;
    });
    try {
      callGlobal(action, args);
    } catch (err) {
      console.error('[ui-actions] error en', action, err);
      if (typeof showToast === 'function') showToast('No se pudo completar la acción', 'error');
    }
  }, false);

  // Acciones auxiliares usadas por plantillas dinámicas
  window.copyPageLink = function () {
    if (navigator.clipboard) navigator.clipboard.writeText(location.href);
    if (typeof showToast === 'function') showToast('Link copiado');
  };
  window.closeModalById = function (id) {
    var el = document.getElementById(id);
    if (el && typeof closeModal === 'function') closeModal(el);
    else if (el) el.classList.remove('show');
  };
  window.showProductModal = function () {
    var el = document.getElementById('productModal');
    if (el) el.classList.add('show');
  };
  window.windowPrint = function () { window.print(); };
  window.windowClose = function () { window.close(); };
  window.closeFormalizeModal = function () {
    var el = document.getElementById('formalizeQuoteModal');
    if (el) el.classList.remove('show');
  };
  window.clearCompare = function () {
    if (typeof compareList !== 'undefined') compareList = [];
    if (typeof saveCompare === 'function') saveCompare();
    if (typeof updateCompareBar === 'function') updateCompareBar();
  };
  window.addToCartCloseCompare = function (id) {
    if (typeof addToCart === 'function') addToCart(Number(id) || id);
    window.closeModalById('compareModal');
  };
  window.openQuickViewCloseClient = function (id) {
    if (typeof openQuickView === 'function') openQuickView(Number(id) || id);
    window.closeModalById('clientDashboard');
  };
  window.stopPropagation = function () {};


  window.resetProductFilters = function () {
    try {
      document.querySelectorAll('.filter-chip.active,.cat-chip.active').forEach(function (c) { c.classList.remove('active'); });
      if (typeof getFilteredProducts === 'function' && typeof renderProducts === 'function') renderProducts(getFilteredProducts());
    } catch (_) {}
  };
  window.addToCartOpen = function (id) {
    if (typeof addToCart === 'function' && addToCart(Number(id) || id) !== false) {
      if (typeof renderCart === 'function') renderCart();
      if (typeof openCartModal === 'function') openCartModal();
    }
  };
  window.addToCartFromDetail = function (id) {
    var q = +(document.getElementById('qtyInput') && document.getElementById('qtyInput').value) || 1;
    if (typeof addToCart === 'function' && addToCart(Number(id) || id, q) !== false) {
      window.closeModalById('productDetailModal');
      if (typeof renderCart === 'function') renderCart();
      if (typeof openCartModal === 'function') openCartModal();
      else if (typeof openModal === 'function') {
        var cart = document.getElementById('cartModal');
        if (cart) openModal(cart);
      }
    }
  };
  window.closeClientOpenCart = function () {
    window.closeModalById('clientDashboard');
    setTimeout(function () {
      var a = document.getElementById('cartFloating');
      var b = document.getElementById('cartBtn');
      if (a) a.click(); else if (b) b.click();
    }, 200);
  };
  window.resetAdminFilters = function () {
    var s = document.getElementById('adminSearch');
    var c = document.getElementById('adminFilterCategory');
    var st = document.getElementById('adminFilterStock');
    if (s) s.value = '';
    if (c) c.value = '';
    if (st) st.value = '';
    if (typeof renderAdminTable === 'function') renderAdminTable();
  };


  window.showEl = function (id) {
    var el = document.getElementById(id);
    if (el) el.classList.add('show');
  };
  window.noop = function () {};
})();

  // Fallbacks de carrito (por si app.js aún no cargó)
  window.openCartModal = window.openCartModal || function () {
    try {
      if (typeof renderCart === 'function') renderCart();
      var m = document.getElementById('cartModal');
      if (m) {
        m.classList.add('show');
        document.body.classList.add('modal-open');
      }
    } catch (e) { console.error(e); }
  };
