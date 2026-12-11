/**
 * Sincroniza estado de la tienda con SQLite cuando la API está disponible.
 * No rompe el flujo si el servidor está apagado.
 */
(function () {
  async function syncProductsFromDb() {
    if (typeof DbApi === 'undefined' || !(await DbApi.ready())) return false;
    try {
      const list = await DbApi.getProducts();
      if (!Array.isArray(list) || !list.length) return false;
      if (typeof products !== 'undefined') {
        products.length = 0;
        list.forEach((p) => products.push(p));
        if (typeof saveProducts === 'function') saveProducts();
      }
      try {
        if (typeof renderProducts === 'function' && document.getElementById('productsGrid')) {
          renderProducts(typeof getFilteredProducts === 'function' ? getFilteredProducts() : products);
        }
      } catch (_) {}
      console.info('[Absolut360] Productos cargados desde SQLite:', list.length);
      return true;
    } catch (e) {
      console.warn('syncProductsFromDb', e);
      return false;
    }
  }

  async function pushClaim(entry) {
    if (typeof DbApi === 'undefined' || !(await DbApi.ready())) return null;
    try {
      return await DbApi.createClaim({
        id: entry.id,
        type: entry.type,
        name: entry.name,
        doc: entry.doc,
        email: entry.email,
        phone: entry.phone,
        order: entry.order,
        detail: entry.detail,
        request: entry.request
      });
    } catch (e) {
      console.warn('pushClaim', e);
      return null;
    }
  }

  async function pushQuote(q) {
    if (typeof DbApi === 'undefined' || !(await DbApi.ready())) return null;
    try {
      return await DbApi.createQuote({
        id: q.id,
        product_id: q.productId || q.product_id,
        product_name: q.productName || q.product_name || q.name,
        client_name: q.name || q.client_name || q.clientName,
        client_email: q.email || q.client_email,
        client_phone: q.phone || q.client_phone,
        qty: q.qty || 1,
        message: q.message || q.notes || '',
        token: q.token
      });
    } catch (e) {
      console.warn('pushQuote', e);
      return null;
    }
  }

  async function pushOrder(o) {
    if (typeof DbApi === 'undefined' || !(await DbApi.ready())) return null;
    try {
      return await DbApi.createOrder({
        id: o.id,
        user_id: o.userId || o.user_id || null,
        client_name: o.clientName || o.userName || o.customerName || o.name || (o.user && o.user.name) || '',
        client_email: o.clientEmail || o.userEmail || o.customerEmail || o.email || (o.user && o.user.email) || '',
        items: o.items || [],
        total: o.total || 0,
        status: o.status || 'pendiente',
        payment_status: o.paymentStatus || o.payment_status || 'pendiente'
      });
    } catch (e) {
      console.warn('pushOrder', e);
      return null;
    }
  }

  async function pushProduct(p) {
    if (typeof DbApi === 'undefined' || !(await DbApi.ready())) return null;
    try {
      return await DbApi.saveProduct(p);
    } catch (e) {
      console.warn('pushProduct', e);
      return null;
    }
  }

  async function loadClaimsToLocal() {
    if (typeof DbApi === 'undefined' || !(await DbApi.ready())) return;
    try {
      const list = await DbApi.listClaims();
      const mapped = (list || []).map((c) => ({
        id: c.id,
        type: c.type,
        name: c.name,
        doc: c.doc,
        email: c.email,
        phone: c.phone,
        order: c.order_ref || c.order,
        detail: c.detail,
        request: c.request,
        date: c.created_at,
        seenByAdmin: !!c.seen_by_admin,
        status: c.status
      }));
      localStorage.setItem('claims', JSON.stringify(mapped));
      if (typeof window !== 'undefined') window.__claimsFromDb = mapped;
    } catch (e) {
      console.warn('loadClaimsToLocal', e);
    }
  }

  window.A360DbSync = {
    syncProductsFromDb,
    pushClaim,
    pushQuote,
    pushOrder,
    pushProduct,
    loadClaimsToLocal
  };

  // Auto: al cargar, traer productos y claims desde SQLite
  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(async () => {
      await syncProductsFromDb();
      await loadClaimsToLocal();
      try {
        if (typeof renderAdminClaims === 'function') renderAdminClaims();
      } catch (_) {}
      try {
        if (typeof updateAdminNavBadges === 'function') updateAdminNavBadges();
      } catch (_) {}
    }, 400);
  });

  // Envolver saveQuotes / saveOrders si existen más tarde
  function patchSavers() {
    if (typeof saveQuotes === 'function' && !saveQuotes.__a360Patched) {
      const orig = saveQuotes;
      window.saveQuotes = function () {
        orig();
        try {
          const q = (typeof quotes !== 'undefined' && quotes[0]) ? quotes[0] : null;
          if (q) pushQuote(q);
        } catch (_) {}
      };
      window.saveQuotes.__a360Patched = true;
    }
    if (typeof saveOrders === 'function' && !saveOrders.__a360Patched) {
      const orig = saveOrders;
      window.saveOrders = function () {
        orig();
        try {
          const o = (typeof orders !== 'undefined' && orders[0]) ? orders[0] : null;
          if (o) pushOrder(o);
        } catch (_) {}
      };
      window.saveOrders.__a360Patched = true;
    }
    if (typeof saveProducts === 'function' && !saveProducts.__a360Patched) {
      const orig = saveProducts;
      window.saveProducts = function () {
        orig();
        // no push masivo; el panel puede llamar pushProduct
      };
      window.saveProducts.__a360Patched = true;
    }
  }
  document.addEventListener('DOMContentLoaded', () => setTimeout(patchSavers, 600));
})();
