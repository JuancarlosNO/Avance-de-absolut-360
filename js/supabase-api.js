/**
 * Absolut 360 — cliente Supabase
 * Cargar DESPUÉS de config.js y del CDN de @supabase/supabase-js
 *
 * Si SUPABASE_CONFIG no está activo, no hace nada (fallback localStorage / SQLite).
 */
(function (global) {
  'use strict';

  function getConfig() {
    try {
      if (typeof SUPABASE_CONFIG !== 'undefined' && SUPABASE_CONFIG && SUPABASE_CONFIG.enabled) {
        return SUPABASE_CONFIG;
      }
      const saved = JSON.parse(localStorage.getItem('A360_SUPABASE') || 'null');
      if (saved && saved.url && saved.anonKey) {
        return { enabled: true, url: saved.url, anonKey: saved.anonKey };
      }
    } catch (_) {}
    return null;
  }

  let client = null;
  let readyPromise = null;

  function ensureClient() {
    const cfg = getConfig();
    if (!cfg || !cfg.url || !cfg.anonKey) return null;
    if (client) return client;
    if (typeof supabase === 'undefined' || !supabase.createClient) {
      console.warn('[Absolut360] CDN de Supabase no cargado');
      return null;
    }
    client = supabase.createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: window.sessionStorage
      }
    });
    return client;
  }

  async function ready() {
    if (readyPromise) return readyPromise;
    readyPromise = (async () => {
      const c = ensureClient();
      if (!c) return false;
      try {
        // ping ligero
        const { error } = await c.from('products').select('id').limit(1);
        if (error && String(error.message || '').includes('relation')) {
          console.warn('[Absolut360] Tablas no creadas. Ejecuta supabase/schema.sql');
          return false;
        }
        return true;
      } catch (e) {
        console.warn('[Absolut360] Supabase no disponible', e);
        return false;
      }
    })();
    return readyPromise;
  }

  function mapProduct(r) {
    if (!r) return null;
    return {
      id: Number(r.id),
      name: r.name,
      category: r.category,
      price: Number(r.price),
      oldPrice: r.old_price != null ? Number(r.old_price) : null,
      stock: Number(r.stock) || 0,
      rating: Number(r.rating) || 0,
      reviews: Number(r.reviews) || 0,
      image: r.image || '',
      inStock: r.in_stock !== false,
      offer: !!r.offer,
      isNew: !!r.is_new,
      description: r.description || '',
      features: Array.isArray(r.features) ? r.features : (typeof r.features === 'string' ? JSON.parse(r.features || '[]') : []),
      sku: r.sku || '',
      tag: r.tag || null
    };
  }

  function genId(prefix) {
    if (typeof genSecureToken === 'function') return genSecureToken(prefix);
    return prefix + '-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 8).toUpperCase();
  }

  const SbApi = {
    enabled: () => !!getConfig(),
    ready,
    client: () => ensureClient(),

    async getProducts() {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.from('products').select('*').order('id');
      if (error) throw error;
      return (data || []).map(mapProduct);
    },

    async createQuote(q) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const id = q.id || genId('COT');
      const token = q.token || genId('TOK');
      const row = {
        id,
        product_id: q.productId || q.product_id || null,
        product_name: q.productName || q.product_name || 'Consulta general',
        client_name: q.name || q.client_name || '',
        client_email: q.email || q.client_email || '',
        client_phone: q.phone || q.client_phone || '',
        qty: Number(q.qty) || 1,
        message: q.message || '',
        status: q.status || 'nueva',
        token,
        seen_by_admin: false
      };
      const { data, error } = await c.from('quotes').insert(row).select('id, token').single();
      if (error) throw error;
      return { ok: true, id: data.id, token: data.token };
    },

    async listQuotes() {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.from('quotes').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []).map((r) => ({
        id: r.id,
        productId: r.product_id,
        productName: r.product_name,
        name: r.client_name,
        email: r.client_email,
        phone: r.client_phone,
        qty: r.qty,
        message: r.message,
        status: r.status,
        token: r.token,
        amount: r.amount,
        unitPrice: r.unit_price,
        notes: r.notes,
        seenByAdmin: !!r.seen_by_admin,
        acceptedAt: r.accepted_at,
        orderId: r.order_id,
        date: r.created_at
      }));
    },

    async formalizeQuote(id, amount, unitPrice, notes) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.from('quotes').update({
        amount: Number(amount),
        unit_price: unitPrice != null ? Number(unitPrice) : null,
        notes: notes || '',
        status: 'enviada',
        seen_by_admin: true
      }).eq('id', id).select('*').single();
      if (error) throw error;
      return data;
    },

    async acceptQuoteByToken(token) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.rpc('accept_quote_by_token', { p_token: token });
      if (error) throw error;
      return data;
    },

    async getQuoteByToken(token) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.rpc('get_quote_by_token', { p_token: token });
      if (error) throw error;
      return (data && data[0]) || null;
    },

    async createOrder(o) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const id = o.id || genId('ORD');
      const row = {
        id,
        user_id: o.userId || o.user_id || null,
        client_name: o.clientName || o.customerName || o.name || '',
        client_email: o.clientEmail || o.customerEmail || o.email || '',
        client_phone: o.clientPhone || o.customerPhone || o.phone || '',
        items: o.items || [],
        subtotal: Number(o.subtotal) || Number(o.total) || 0,
        total: Number(o.total) || 0,
        discount: Number(o.discount) || 0,
        status: o.status || 'pendiente',
        payment_status: o.paymentStatus || o.payment_status || 'pendiente',
        payment_method: o.paymentMethod || o.payment_method || '',
        from_quote_id: o.fromQuoteId || null,
        notes: o.notes || '',
        seen_by_admin: false
      };
      const { data, error } = await c.from('orders').insert(row).select('id').single();
      if (error) throw error;
      return { ok: true, id: data.id };
    },

    async listOrders() {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.from('orders').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },

    async createClaim(entry) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const id = entry.id || genId('REC');
      const row = {
        id,
        type: entry.type || 'reclamo',
        name: entry.name || '',
        doc: entry.doc || '',
        email: entry.email || '',
        phone: entry.phone || '',
        order_ref: entry.order || entry.order_ref || '',
        detail: entry.detail || '',
        request: entry.request || '',
        status: 'recibida',
        seen_by_admin: false
      };
      const { data, error } = await c.from('claims').insert(row).select('id').single();
      if (error) throw error;
      return { ok: true, id: data.id };
    },

    async listClaims() {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.from('claims').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },

    // Auth Supabase (opcional, reemplaza login demo)
    async signUp(email, password, name) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.auth.signUp({
        email,
        password,
        options: { data: { name: name || '' } }
      });
      if (error) throw error;
      return data;
    },

    async signIn(email, password) {
      const c = ensureClient();
      if (!c) throw new Error('Supabase no configurado');
      const { data, error } = await c.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    },

    async signOut() {
      const c = ensureClient();
      if (!c) return;
      await c.auth.signOut();
    },

    async getSession() {
      const c = ensureClient();
      if (!c) return null;
      const { data } = await c.auth.getSession();
      return data.session || null;
    },

    async getProfile() {
      const c = ensureClient();
      if (!c) return null;
      const { data: { user } } = await c.auth.getUser();
      if (!user) return null;
      const { data, error } = await c.from('profiles').select('*').eq('id', user.id).single();
      if (error) return null;
      return data;
    },

    /** Guarda URL + clave pública en el navegador (solo demo) */
    saveConfig(url, anonKey) {
      localStorage.setItem('A360_SUPABASE', JSON.stringify({
        url: String(url || '').trim(),
        anonKey: String(anonKey || '').trim()
      }));
      client = null;
      readyPromise = null;
    }
  };

  global.SbApi = SbApi;
  global.A360Supabase = SbApi;

  document.addEventListener('DOMContentLoaded', async () => {
    try {
      if (!SbApi.enabled()) return;
      const ok = await ready();
      if (ok) {
        console.info('[Absolut360] Supabase activo');
        document.documentElement.setAttribute('data-a360-supabase', '1');
        try {
          const b = document.createElement('div');
          b.id = 'a360SbBadge';
          b.textContent = 'Supabase';
          b.title = 'Datos en la nube (RLS activo)';
          b.style.cssText = 'position:fixed;left:10px;bottom:42px;z-index:9999;font:11px/1 system-ui;padding:6px 10px;border-radius:999px;background:#3b82f6;color:#fff;opacity:.9;pointer-events:none';
          document.body.appendChild(b);
        } catch (_) {}
        // Cargar productos desde Supabase si hay
        try {
          const list = await SbApi.getProducts();
          if (Array.isArray(list) && list.length && typeof products !== 'undefined') {
            products.length = 0;
            list.forEach((p) => products.push(p));
            if (typeof saveProducts === 'function') saveProducts();
            if (typeof renderProducts === 'function' && document.getElementById('productsGrid')) {
              renderProducts(typeof getFilteredProducts === 'function' ? getFilteredProducts() : products);
            }
          }
        } catch (e) {
          console.warn('sync products supabase', e);
        }
      }
    } catch (_) {}
  });
})(typeof window !== 'undefined' ? window : globalThis);
