/**
 * Cliente API SQLite — Absolut 360
 * Con servidor (PORT=8787): lee/escribe en DB local
 * Sin servidor: la app usa almacenamiento del navegador
 */
(function (global) {
  const API_BASE = (function () {
    try {
      if (location.protocol === 'file:') return 'http://127.0.0.1:8787';
      if (location.port === '8787' || location.port === '') return location.origin;
      return location.origin;
    } catch (_) {
      return 'http://127.0.0.1:8787';
    }
  })();

  let apiReady = null;

  function getAdminToken() {
    try {
      return (
        (typeof localStorage !== 'undefined' && localStorage.getItem('A360_ADMIN_TOKEN')) ||
        (global.A360_ADMIN_TOKEN) ||
        ''
      );
    } catch (_) {
      return global.A360_ADMIN_TOKEN || '';
    }
  }

  /** Persiste credencial de sesión de operador en el navegador. */
  function setAdminToken(token) {
    try {
      if (token) localStorage.setItem('A360_ADMIN_TOKEN', String(token));
      else localStorage.removeItem('A360_ADMIN_TOKEN');
    } catch (_) {}
    global.A360_ADMIN_TOKEN = token || '';
  }

  async function checkApi() {
    if (apiReady !== null) return apiReady;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1200);
      const r = await fetch(API_BASE + '/api/health', { method: 'GET', signal: ctrl.signal });
      clearTimeout(t);
      apiReady = r.ok;
    } catch (_) {
      apiReady = false;
    }
    return apiReady;
  }

  async function api(path, options = {}) {
    const ok = await checkApi();
    if (!ok) throw new Error('API no disponible');

    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    // Adjuntar credencial de sesión si existe (rutas protegidas)
    if (options.admin) {
      const tok = getAdminToken();
      if (tok) {
        headers['X-Admin-Token'] = tok;
        headers['Authorization'] = 'Bearer ' + tok;
      }
    }

    const res = await fetch(API_BASE + path, {
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || ('HTTP ' + res.status));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  const DbApi = {
    base: API_BASE,
    ready: checkApi,
    isOnline: () => !!apiReady,
    getAdminToken,
    setAdminToken,

    getProducts: () => api('/api/products'),
    getProduct: (id) => api('/api/products/' + id),
    saveProduct: (p) => {
      if (p.id) return api('/api/products/' + p.id, { method: 'PUT', body: JSON.stringify(p), admin: true });
      return api('/api/products', { method: 'POST', body: JSON.stringify(p), admin: true });
    },
    createProduct: (p) => api('/api/products', { method: 'POST', body: JSON.stringify(p), admin: true }),
    deleteProduct: (id) => api('/api/products/' + id, { method: 'DELETE', admin: true }),

    login: (email, password) =>
      api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    getUsers: () => api('/api/users', { admin: true }),

    createOrder: (payload) => api('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),
    listOrders: () => api('/api/orders', { admin: true }),

    createQuote: (payload) => api('/api/quotes', { method: 'POST', body: JSON.stringify(payload) }),
    listQuotes: () => api('/api/quotes', { admin: true }),
    acceptQuote: (token) =>
      api('/api/quotes/accept', { method: 'POST', body: JSON.stringify({ token }) }),

    getSettings: () => api('/api/settings'),
    putSettings: (payload) =>
      api('/api/settings', { method: 'PUT', body: JSON.stringify(payload), admin: true }),

    createClaim: (payload) => api('/api/claims', { method: 'POST', body: JSON.stringify(payload) }),
    listClaims: () => api('/api/claims', { admin: true }),
    markClaimSeen: (id) =>
      api('/api/claims/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: JSON.stringify({ seen_by_admin: true }),
        admin: true
      })
  };

  global.DbApi = DbApi;
  global.A360_API_BASE = API_BASE;
  global.setA360AdminToken = setAdminToken;

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      const ok = await checkApi();
      window.__A360_DB__ = ok;
      if (ok) {
        console.info('[Absolut360] SQLite API activa →', API_BASE);
        document.documentElement.setAttribute('data-a360-db', '1');
        try {
          const b = document.createElement('div');
          b.id = 'a360DbBadge';
          b.textContent = 'DB SQLite';
          b.title = 'Conectado a ' + API_BASE;
          b.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:9999;font:11px/1 system-ui;padding:6px 10px;border-radius:999px;background:#059669;color:#fff;opacity:.85;pointer-events:none';
          document.body.appendChild(b);
        } catch (_) {}
      } else {
        console.info('[Absolut360] Modo offline (inicia API: PORT=8787 node server.js)');
      }
    } catch (_) {}
  });
})(typeof window !== 'undefined' ? window : global);
