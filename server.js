/**
 * API REST Absolut 360 + SQLite (sql.js) — versión endurecida
 * Uso: A360_ADMIN_TOKEN=<secreto> PORT=8787 node server.js
 *
 * Mejoras de seguridad:
 * - Token de admin (Bearer / X-Admin-Token) en rutas sensibles
 * - Rate limiting (login + cotizaciones)
 * - Headers de seguridad (CSP, X-Frame-Options, nosniff, etc.)
 * - Contraseñas hasheadas (SHA-256 + salt, compatible con crypto-demo del front)
 * - Bloqueo de acceso a archivos sensibles (.db, .env, .git, node_modules)
 * - Límite de tamaño de body
 * - CORS configurable (no * en producción)
 * - Path traversal ya protegido
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { openDb, persist, migrate, seed, ensureAdminFromEnv, all, get, run, DB_PATH } = require('./db-init');

const PORT = process.env.PORT || 8787;
const ROOT = __dirname;
const MAX_BODY_BYTES = 256 * 1024; // 256 KB
const ADMIN_TOKEN = process.env.A360_ADMIN_TOKEN || '';
const CORS_ORIGIN = process.env.A360_CORS_ORIGIN || '*'; // en prod: https://tudominio.com
const IS_PROD = process.env.NODE_ENV === 'production';

let db;

// ---------------------------------------------------------------------------
// Hash de contraseñas (mismo formato que js/crypto-demo.js: sha256$salt$hash)
// ---------------------------------------------------------------------------
const HASH_PREFIX = 'sha256$';

function sha256Hex(str) {
  return crypto.createHash('sha256').update(String(str), 'utf8').digest('hex');
}

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(8).toString('hex');
  const h = sha256Hex(salt + ':' + String(password == null ? '' : password));
  return HASH_PREFIX + salt + '$' + h;
}

function isHashed(stored) {
  return typeof stored === 'string' && stored.indexOf(HASH_PREFIX) === 0;
}

function verifyPassword(password, stored) {
  if (stored == null) return false;
  if (isHashed(stored)) {
    const rest = stored.slice(HASH_PREFIX.length);
    const idx = rest.indexOf('$');
    if (idx < 0) return false;
    const salt = rest.slice(0, idx);
    return hashPassword(password, salt) === stored;
  }
  // Compatibilidad: usuarios antiguos en texto plano (migrar al volar)
  return String(password) === String(stored);
}

/** Migra contraseñas en claro de la tabla users a hash. */
function migratePasswordsIfNeeded() {
  const rows = all(db, 'SELECT id, password FROM users');
  let changed = 0;
  for (const u of rows) {
    if (u.password && !isHashed(u.password)) {
      run(db, 'UPDATE users SET password = ? WHERE id = ?', [hashPassword(u.password), u.id]);
      changed++;
    }
  }
  if (changed > 0) {
    persist(db);
    console.log('[security] Migradas', changed, 'contraseñas a hash sha256$salt$hash');
  }
}

// ---------------------------------------------------------------------------
// Rate limiting simple en memoria
// ---------------------------------------------------------------------------
const rateBuckets = new Map(); // key -> { count, resetAt }

function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  let b = rateBuckets.get(key);
  if (!b || now >= b.resetAt) {
    b = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(key, b);
  }
  b.count++;
  if (b.count > limit) {
    return { ok: false, retryAfter: Math.ceil((b.resetAt - now) / 1000) };
  }
  return { ok: true };
}

// Limpieza periódica de buckets
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of rateBuckets) {
    if (now >= b.resetAt) rateBuckets.delete(k);
  }
}, 60_000).unref();

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  if (xf) return String(xf).split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

// ---------------------------------------------------------------------------
// Helpers HTTP
// ---------------------------------------------------------------------------
function securityHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Resource-Policy': 'same-origin',
    // CSP orientada a app estática + posibles CDNs de demo
    // CSP endurecida: sin wildcards amplios en img-src; scripts solo self + EmailJS CDN.
    // 'unsafe-inline' se mantiene por onclick/style inline de la demo (quitar requiere refactor).
    // CSP estricta: sin unsafe-inline (acciones UI vía js/ui-actions.js + clases CSS).
    // style-src incluye 'unsafe-inline' porque la UI usa clases + algunos estilos dinámicos
    // (preview, delays de animación, colores de swatch). script-src sigue sin inline.
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://api.emailjs.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'"
    ].join('; '),
    ...extra
  };
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Token',
    'Access-Control-Max-Age': '86400'
  };
}

function json(res, status, body, extraHeaders = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    ...securityHeaders(),
    ...corsHeaders(),
    ...extraHeaders
  });
  res.end(data);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Payload too large'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(Object.assign(new Error('JSON inválido'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function requireAdmin(req, res) {
  if (!ADMIN_TOKEN) {
    // Sin credencial de API: en desarrollo se avisa, en producción se bloquea
    if (IS_PROD) {
      json(res, 503, { error: 'Admin token no configurado en el servidor' });
      return false;
    }
    console.warn('[security] A360_ADMIN_TOKEN no definido — endpoints admin abiertos (solo dev)');
    return true;
  }
  const auth = req.headers['authorization'] || '';
  const headerToken = req.headers['x-admin-token'] || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const provided = bearer || headerToken;
  if (!provided || provided !== ADMIN_TOKEN) {
    json(res, 401, { error: 'No autorizado. Se requiere autorización.' });
    return false;
  }
  return true;
}

function mapProduct(r) {
  if (!r) return null;
  let features = [];
  try { features = JSON.parse(r.features || '[]'); } catch (_) {}
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    price: r.price,
    oldPrice: r.old_price,
    stock: r.stock,
    rating: r.rating,
    reviews: r.reviews,
    image: r.image,
    inStock: !!r.in_stock,
    offer: !!r.offer,
    isNew: !!r.is_new,
    description: r.description,
    features,
    sku: r.sku,
    tag: r.tag
  };
}

function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  const map = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.md': 'text/markdown; charset=utf-8',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2'
  };
  return map[ext] || 'application/octet-stream';
}

const BLOCKED_PATH_PARTS = [
  '/.env', '/.git/', '/node_modules/', '/data/',
  '.db', '.sqlite', '.sqlite3', '.pem', '.key', '.crt'
];

function isBlockedPath(rel) {
  const lower = rel.toLowerCase();
  return BLOCKED_PATH_PARTS.some((p) => lower.includes(p));
}

function serveStatic(req, res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/') rel = '/app.html';

  if (isBlockedPath(rel)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', ...securityHeaders() });
    res.end('Forbidden');
    return;
  }

  const file = path.normalize(path.join(ROOT, rel));
  if (!file.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', ...securityHeaders() });
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...securityHeaders() });
    res.end('Not found');
    return;
  }

  const stream = fs.createReadStream(file);
  const headers = {
    'Content-Type': contentType(file),
    ...securityHeaders()
  };
  // Cache corto para assets estáticos
  if (/\.(css|js|png|jpg|jpeg|webp|svg|woff2?)$/i.test(file)) {
    headers['Cache-Control'] = 'public, max-age=3600';
  } else {
    headers['Cache-Control'] = 'no-cache';
  }
  res.writeHead(200, headers);
  stream.pipe(res);
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
async function handleApi(req, res, pathname) {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { ...securityHeaders(), ...corsHeaders() });
    return res.end();
  }

  // Health (público)
  if (pathname === '/api/health' && req.method === 'GET') {
    return json(res, 200, {
      ok: true,
      db: path.basename(DB_PATH),
      engine: 'sql.js (SQLite)',
      adminAuth: !!ADMIN_TOKEN
    });
  }

  // --- Products (lectura pública; escritura protegida) ---
  if (pathname === '/api/products' && req.method === 'GET') {
    const rows = all(db, 'SELECT * FROM products ORDER BY id');
    return json(res, 200, rows.map(mapProduct));
  }
  if (pathname.startsWith('/api/products/') && req.method === 'GET') {
    const id = Number(pathname.split('/').pop());
    const row = get(db, 'SELECT * FROM products WHERE id = ?', [id]);
    if (!row) return json(res, 404, { error: 'Producto no encontrado' });
    return json(res, 200, mapProduct(row));
  }

  if (pathname === '/api/products' && req.method === 'POST') {
    if (!requireAdmin(req, res)) return;
    const body = await readBody(req);
    const max = get(db, 'SELECT MAX(id) AS m FROM products');
    const id = body.id || ((max && max.m) ? max.m + 1 : 1);
    run(db, `INSERT OR REPLACE INTO products
      (id,name,category,price,old_price,stock,rating,reviews,image,in_stock,offer,is_new,description,features,sku,tag)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
      id,
      String(body.name || 'Producto').slice(0, 200),
      String(body.category || '').slice(0, 100),
      Number(body.price) || 0,
      body.oldPrice ?? body.old_price ?? null,
      Number(body.stock) || 0,
      Number(body.rating) || 0,
      Number(body.reviews) || 0,
      String(body.image || '').slice(0, 500),
      body.inStock !== false && body.in_stock !== 0 ? 1 : 0,
      body.offer ? 1 : 0,
      body.isNew || body.is_new ? 1 : 0,
      String(body.description || '').slice(0, 5000),
      JSON.stringify(Array.isArray(body.features) ? body.features.slice(0, 50) : []),
      String(body.sku || '').slice(0, 80),
      body.tag ? String(body.tag).slice(0, 40) : null
    ]);
    persist(db);
    return json(res, 201, { ok: true, id });
  }

  if (pathname.startsWith('/api/products/') && req.method === 'PUT') {
    if (!requireAdmin(req, res)) return;
    const id = Number(pathname.split('/').pop());
    const body = await readBody(req);
    run(db, `UPDATE products SET
      name=?, category=?, price=?, old_price=?, stock=?, rating=?, reviews=?, image=?,
      in_stock=?, offer=?, is_new=?, description=?, features=?, sku=?, tag=?
      WHERE id=?`, [
      String(body.name || '').slice(0, 200),
      String(body.category || '').slice(0, 100),
      Number(body.price) || 0,
      body.oldPrice ?? body.old_price ?? null,
      Number(body.stock) || 0,
      Number(body.rating) || 0,
      Number(body.reviews) || 0,
      String(body.image || '').slice(0, 500),
      body.inStock !== false ? 1 : 0,
      body.offer ? 1 : 0,
      body.isNew ? 1 : 0,
      String(body.description || '').slice(0, 5000),
      JSON.stringify(Array.isArray(body.features) ? body.features.slice(0, 50) : []),
      String(body.sku || '').slice(0, 80),
      body.tag ? String(body.tag).slice(0, 40) : null,
      id
    ]);
    persist(db);
    return json(res, 200, { ok: true, id });
  }

  if (pathname.startsWith('/api/products/') && req.method === 'DELETE') {
    if (!requireAdmin(req, res)) return;
    const id = Number(pathname.split('/').pop());
    run(db, 'DELETE FROM products WHERE id = ?', [id]);
    persist(db);
    return json(res, 200, { ok: true });
  }

  // --- Users (protegido) ---
  if (pathname === '/api/users' && req.method === 'GET') {
    if (!requireAdmin(req, res)) return;
    const rows = all(db, 'SELECT id,name,email,role,phone,address,points,level,created_at FROM users');
    return json(res, 200, rows);
  }

  // --- Login (público + rate limit) ---
  if (pathname === '/api/auth/login' && req.method === 'POST') {
    const ip = clientIp(req);
    const rl = rateLimit('login:' + ip, 10, 15 * 60 * 1000); // 10 intentos / 15 min
    if (!rl.ok) {
      return json(res, 429, { ok: false, error: 'Demasiados intentos. Espera unos minutos.' }, {
        'Retry-After': String(rl.retryAfter)
      });
    }
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const password = String(body.password || '');
    if (!email || !password) {
      return json(res, 400, { ok: false, error: 'Email y contraseña requeridos' });
    }
    const user = get(db, 'SELECT * FROM users WHERE lower(email) = ?', [email]);
    if (!user || !verifyPassword(password, user.password)) {
      // Mensaje genérico: no revelar si el email existe
      return json(res, 401, { ok: false, error: 'Credenciales inválidas' });
    }
    // Migración al vuelo si estaba en texto plano
    if (!isHashed(user.password)) {
      const hashed = hashPassword(password);
      run(db, 'UPDATE users SET password = ? WHERE id = ?', [hashed, user.id]);
      persist(db);
    }
    return json(res, 200, {
      ok: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        address: user.address,
        points: user.points,
        level: user.level
      }
    });
  }

  // --- Orders ---
  if (pathname === '/api/orders' && req.method === 'GET') {
    if (!requireAdmin(req, res)) return;
    const rows = all(db, 'SELECT * FROM orders ORDER BY created_at DESC');
    return json(res, 200, rows.map((o) => ({
      ...o,
      items: (() => { try { return JSON.parse(o.items); } catch { return []; } })()
    })));
  }
  if (pathname === '/api/orders' && req.method === 'POST') {
    const body = await readBody(req);
    const id = body.id || ('ORD-' + Date.now().toString(36).toUpperCase());
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
    // Validar precios en servidor: no confiar en total ni unitPrice del cliente
    const validatedItems = [];
    let computedTotal = 0;
    for (const it of rawItems) {
      const pid = it.product_id || it.id || it.productId;
      const qty = Math.min(Math.max(Number(it.qty || it.quantity) || 1, 1), 999);
      if (!pid) continue;
      const prod = get(db, 'SELECT id, name, price, stock FROM products WHERE id = ?', [pid]);
      if (!prod) {
        return json(res, 400, { error: 'Producto no encontrado: ' + pid });
      }
      const unit = Number(prod.price) || 0;
      const line = Math.round(unit * qty * 100) / 100;
      computedTotal += line;
      validatedItems.push({
        product_id: prod.id,
        name: prod.name,
        qty,
        unitPrice: unit,
        lineTotal: line
      });
    }
    if (validatedItems.length === 0) {
      return json(res, 400, { error: 'Pedido sin ítems válidos' });
    }
    computedTotal = Math.round(computedTotal * 100) / 100;
    // Tolerancia mínima por redondeo; rechazar manipulación clara
    const clientTotal = Number(body.total);
    if (Number.isFinite(clientTotal) && Math.abs(clientTotal - computedTotal) > 0.05) {
      return json(res, 400, {
        error: 'Total no coincide con precios del servidor',
        serverTotal: computedTotal
      });
    }
    run(db, `INSERT INTO orders (id,user_id,client_name,client_email,items,total,status,payment_status,created_at)
      VALUES (?,?,?,?,?,?,?,?,?)`, [
      id,
      body.user_id || null,
      String(body.client_name || '').slice(0, 120),
      String(body.client_email || '').slice(0, 120),
      JSON.stringify(validatedItems),
      computedTotal,
      String(body.status || 'pendiente').slice(0, 40),
      String(body.payment_status || 'pendiente').slice(0, 40),
      new Date().toISOString()
    ]);
    persist(db);
    return json(res, 201, { ok: true, id, total: computedTotal });
  }

  // --- Quotes ---
  if (pathname === '/api/quotes' && req.method === 'GET') {
    if (!requireAdmin(req, res)) return;
    return json(res, 200, all(db, 'SELECT * FROM quotes ORDER BY created_at DESC'));
  }
  if (pathname === '/api/quotes' && req.method === 'POST') {
    const ip = clientIp(req);
    const rl = rateLimit('quote:' + ip, 15, 60 * 60 * 1000); // 15 / hora
    if (!rl.ok) {
      return json(res, 429, { error: 'Demasiadas cotizaciones. Intenta más tarde.' }, {
        'Retry-After': String(rl.retryAfter)
      });
    }
    const body = await readBody(req);
    // Honeypot: si viene un campo "website" relleno, silenciar (bot)
    if (body.website || body.hp || body._honey) {
      return json(res, 201, { ok: true, id: 'COT-OK' });
    }
    const id = body.id || ('COT-' + Date.now().toString(36).toUpperCase());
    const token = body.token || ('T-' + crypto.randomBytes(16).toString('hex').toUpperCase());
    run(db, `INSERT INTO quotes (id,product_id,product_name,client_name,client_email,client_phone,qty,message,status,token,seen_by_admin,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, [
      id,
      body.product_id || null,
      String(body.product_name || '').slice(0, 200),
      String(body.client_name || '').slice(0, 120),
      String(body.client_email || '').slice(0, 120),
      String(body.client_phone || '').slice(0, 30),
      Math.min(Math.max(Number(body.qty) || 1, 1), 9999),
      String(body.message || '').slice(0, 2000),
      'pendiente',
      token,
      0,
      new Date().toISOString()
    ]);
    persist(db);
    return json(res, 201, { ok: true, id, token });
  }
  // Aceptar cotización solo con token válido (no confiar en el cliente)
  if (pathname === '/api/quotes/accept' && req.method === 'POST') {
    const body = await readBody(req);
    const token = String(body.token || '').trim();
    if (!token || token.length < 8) {
      return json(res, 400, { error: 'Token inválido' });
    }
    const q = get(db, 'SELECT * FROM quotes WHERE token = ?', [token]);
    if (!q) {
      return json(res, 404, { error: 'Cotización no encontrada o token incorrecto' });
    }
    if (q.status === 'aceptada') {
      return json(res, 200, { ok: true, id: q.id, status: 'aceptada', already: true });
    }
    run(db, `UPDATE quotes SET status = 'aceptada' WHERE id = ? AND token = ?`, [q.id, token]);
    persist(db);
    return json(res, 200, { ok: true, id: q.id, status: 'aceptada' });
  }

  // --- Settings (empresa: logo, RUC, Yape/Plin) — persistidos en SQLite ---
  if (pathname === '/api/settings' && req.method === 'GET') {
    const rows = all(db, 'SELECT key, value FROM settings');
    const out = {};
    for (const r of rows) {
      try { out[r.key] = JSON.parse(r.value); } catch { out[r.key] = r.value; }
    }
    return json(res, 200, out);
  }
  if (pathname === '/api/settings' && req.method === 'PUT') {
    if (!requireAdmin(req, res)) return;
    const body = await readBody(req);
    if (!body || typeof body !== 'object') {
      return json(res, 400, { error: 'Body inválido' });
    }
    const now = new Date().toISOString();
    for (const [key, val] of Object.entries(body)) {
      if (!/^[a-zA-Z0-9_]{1,64}$/.test(key)) continue;
      const value = typeof val === 'string' ? val : JSON.stringify(val);
      run(db, `INSERT INTO settings (key, value, updated_at) VALUES (?,?,?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, value.slice(0, 500000), now]);
    }
    persist(db);
    return json(res, 200, { ok: true });
  }

  // --- Claims ---
  if (pathname === '/api/claims' && req.method === 'GET') {
    if (!requireAdmin(req, res)) return;
    return json(res, 200, all(db, 'SELECT * FROM claims ORDER BY created_at DESC'));
  }
  if (pathname === '/api/claims' && req.method === 'POST') {
    const ip = clientIp(req);
    const rl = rateLimit('claim:' + ip, 10, 60 * 60 * 1000);
    if (!rl.ok) {
      return json(res, 429, { error: 'Demasiados envíos. Intenta más tarde.' }, {
        'Retry-After': String(rl.retryAfter)
      });
    }
    const body = await readBody(req);
    if (body.website || body.hp || body._honey) {
      return json(res, 201, { ok: true, id: 'REC-OK' });
    }
    const id = body.id || ('REC-' + Date.now().toString(36).toUpperCase());
    run(db, `INSERT INTO claims (id,type,name,doc,email,phone,order_ref,detail,request,status,seen_by_admin,created_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`, [
      id,
      String(body.type || 'reclamo').slice(0, 40),
      String(body.name || '').slice(0, 120),
      String(body.doc || '').slice(0, 40),
      String(body.email || '').slice(0, 120),
      String(body.phone || '').slice(0, 30),
      String(body.order || body.order_ref || '').slice(0, 80),
      String(body.detail || '').slice(0, 3000),
      String(body.request || '').slice(0, 1000),
      'recibida',
      0,
      new Date().toISOString()
    ]);
    persist(db);
    return json(res, 201, { ok: true, id });
  }
  if (pathname.startsWith('/api/claims/') && req.method === 'PATCH') {
    if (!requireAdmin(req, res)) return;
    const id = pathname.split('/').pop();
    const body = await readBody(req);
    if (body.seen_by_admin != null) {
      run(db, 'UPDATE claims SET seen_by_admin = ? WHERE id = ?', [body.seen_by_admin ? 1 : 0, id]);
    }
    if (body.status) {
      run(db, 'UPDATE claims SET status = ? WHERE id = ?', [String(body.status).slice(0, 40), id]);
    }
    persist(db);
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: 'Ruta API no encontrada', path: pathname });
}

// ---------------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------------
async function start() {
  const opened = await openDb();
  db = opened.db;
  migrate(db);
  seed(db);
  ensureAdminFromEnv(db, hashPassword);
  persist(db);
  migratePasswordsIfNeeded();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      // Bloqueo explícito de rutas sensibles aunque pasen por static
      if (isBlockedPath(url.pathname)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', ...securityHeaders() });
        return res.end('Forbidden');
      }
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(req, res, url.pathname);
      }
      return serveStatic(req, res, url.pathname);
    } catch (e) {
      const code = e.statusCode || 500;
      if (code >= 500) console.error(e);
      json(res, code, { error: code === 500 ? 'Error interno' : String(e.message || e) });
    }
  });

  server.listen(PORT, '127.0.0.1', () => {
    console.log('');
    console.log('  Absolut 360 + SQLite (hardened)');
    console.log('  Tienda:  http://127.0.0.1:' + PORT + '/app.html');
    console.log('  API:     http://127.0.0.1:' + PORT + '/api/health');
    console.log('  DB:      ' + DB_PATH);
    if (ADMIN_TOKEN) {
      console.log('  Admin:   token configurado (A360_ADMIN_TOKEN)');
    } else {
      console.log('  Admin:   ⚠ sin A360_ADMIN_TOKEN — rutas admin abiertas (solo desarrollo)');
      console.log('           export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"');
    }
    console.log('');
  });
}

start().catch((e) => {
  console.error(e);
  process.exit(1);
});
