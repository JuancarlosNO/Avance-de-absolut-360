/**
 * Inicializa absolut360.db (SQLite vía sql.js) y siembra datos demo.
 */
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'absolut360.db');

async function openDb() {
  const SQL = await initSqlJs();
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  let db;
  if (fs.existsSync(DB_PATH)) {
    const buf = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buf);
  } else {
    db = new SQL.Database();
  }
  return { SQL, db };
}

function persist(db) {
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

function run(db, sql, params = []) {
  db.run(sql, params);
}

function all(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function get(db, sql, params = []) {
  const rows = all(db, sql, params);
  return rows[0] || null;
}

function migrate(db) {
  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT,
      price REAL NOT NULL,
      old_price REAL,
      stock INTEGER DEFAULT 0,
      rating REAL DEFAULT 0,
      reviews INTEGER DEFAULT 0,
      image TEXT,
      in_stock INTEGER DEFAULT 1,
      offer INTEGER DEFAULT 0,
      is_new INTEGER DEFAULT 0,
      description TEXT,
      features TEXT,
      sku TEXT,
      tag TEXT
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'client',
      phone TEXT,
      address TEXT,
      points INTEGER DEFAULT 0,
      level TEXT DEFAULT 'Bronce',
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id INTEGER,
      client_name TEXT,
      client_email TEXT,
      items TEXT NOT NULL,
      total REAL,
      status TEXT DEFAULT 'pendiente',
      payment_status TEXT DEFAULT 'pendiente',
      created_at TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );
    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY,
      product_id INTEGER,
      product_name TEXT,
      client_name TEXT,
      client_email TEXT,
      client_phone TEXT,
      qty INTEGER DEFAULT 1,
      message TEXT,
      status TEXT DEFAULT 'pendiente',
      token TEXT,
      seen_by_admin INTEGER DEFAULT 0,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS claims (
      id TEXT PRIMARY KEY,
      type TEXT,
      name TEXT,
      doc TEXT,
      email TEXT,
      phone TEXT,
      order_ref TEXT,
      detail TEXT,
      request TEXT,
      status TEXT DEFAULT 'recibida',
      seen_by_admin INTEGER DEFAULT 0,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT
    );
  `);
}

function seed(db) {
  const n = get(db, 'SELECT COUNT(*) AS c FROM products');
  if (n && n.c > 0) return false;

  const products = [
    [1, 'PACK NETWORKING NFC', 'Productos NFC', 109, null, 40, 4.8, 32, 'images/products/nfc-pack.jpg', 1, 0, 1, 'Pack completo de networking con tarjetas NFC.', '["Tarjetas NFC","Personalización"]', 'NFC-PACK-001', 'PACK'],
    [2, 'TARJETA DE PRESENTACIÓN DIGITAL NFC', 'Tecnología NFC', 90, null, 99, 4.9, 58, 'images/products/nfc-card.jpg', 1, 0, 1, 'Tarjeta de presentación digital NFC Absolut 360.', '["NFC","Personalizable"]', 'NFC-TAR-002', null],
    [3, 'WOWCARD NFC - TARJETA INTELIGENTE', 'Productos NFC', 49, null, 120, 4.7, 41, 'images/products/wowcard.jpg', 1, 1, 0, 'Tarjeta NFC inteligente Wowcard.', '["Chip NFC","Resistente"]', 'NFC-WOW-003', null],
    [4, 'WOWRING NFC - ANILLO INTELIGENTE', 'Productos NFC', 250, null, 25, 4.6, 18, 'images/products/wowring.jpg', 1, 0, 1, 'Anillo inteligente con tecnología NFC.', '["Anillo NFC","Acero"]', 'NFC-RING-004', null],
    [5, 'CUADERNOS PUBLICITARIOS M1 X100', 'Cuadernos', 320, null, 15, 4.5, 22, 'images/products/notebook1.jpg', 1, 0, 0, 'Cuadernos publicitarios M1 personalizados x100.', '["x100","Personalizable"]', 'CUA-M1-100', null],
    [6, 'CUADERNOS PUBLICITARIOS M2 X100', 'Cuadernos', 280, null, 20, 4.4, 15, 'images/products/notebook2.jpg', 1, 0, 0, 'Cuadernos publicitarios M2 x100.', '["x100"]', 'CUA-M2-100', null],
    [7, 'CUADERNOS PUBLICITARIOS M3 X100', 'Cuadernos', 350, null, 12, 4.6, 18, 'images/products/notebook3.jpg', 1, 0, 0, 'Cuadernos publicitarios M3 x100.', '["x100"]', 'CUA-M3-100', null],
    [8, 'CUADERNOS PUBLICITARIOS M4 X100', 'Cuadernos', 300, null, 18, 4.3, 10, 'images/products/notebook4.jpg', 1, 0, 0, 'Cuadernos publicitarios M4 x100.', '["x100"]', 'CUA-M4-100', null],
    [9, 'LANYARDS CORPORATIVOS PERSONALIZADOS', 'Lanyards', 4.5, null, 500, 4.5, 40, 'images/products/lanyard.jpg', 1, 0, 0, 'Lanyards corporativos personalizados.', '["Personalizable"]', 'LAN-001', null],
    [10, 'TOMATODO PUBLICITARIO 750ML', 'Tomatodos', 18.9, 22, 80, 4.5, 35, 'images/products/bottle.jpg', 1, 1, 0, 'Tomatodo publicitario 750ml.', '["750ml","BPA free"]', 'TOM-750', null],
    [11, 'TAZA CERÁMICA PUBLICITARIA', 'Tazas', 12.5, null, 150, 4.4, 28, 'images/products/mug.jpg', 1, 0, 0, 'Taza de cerámica publicitaria.', '["Cerámica","Sublimable"]', 'TAZ-001', null],
    [12, 'KIT LAPICEROS CORPORATIVOS X50', 'Lapiceros', 89, null, 60, 4.2, 19, 'images/products/pens.jpg', 1, 0, 0, 'Kit de 50 lapiceros corporativos.', '["x50","Personalizable"]', 'LAP-050', null]
  ];

  const ins = db.prepare(`INSERT INTO products
    (id,name,category,price,old_price,stock,rating,reviews,image,in_stock,offer,is_new,description,features,sku,tag)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  for (const p of products) {
    ins.run(p);
  }
  ins.free();

  // Contraseñas en texto plano aquí; server.js las migra a sha256$salt$hash al arrancar.
  // (No uses estas credenciales en producción.)
  db.run(
    `INSERT INTO users (id,name,email,password,role,phone,address,points,level,created_at)
     VALUES (1,'Administrador','admin@tutienda.com','sha256$a1b2c3d4e5f60708$8dd87bc4093c288812c2cfd94d10e264d88e1f8c0659071a29668ba536690fa1','admin','','','0','Bronce','2026-01-01'),
            (2,'Cliente Demo','cliente@demo.com','sha256$b2c3d4e5f6070819$a5ce2001dd67fa05832dae8bd5e5b1767fd0f66f2558caf191feb81f2d95df5a','client','999000111','Lima, Perú (demo)',350,'Bronce','2026-02-15')`
  );
  return true;
}

async function main() {
  const { db } = await openDb();
  migrate(db);
  const seeded = seed(db);
  persist(db);
  console.log(seeded ? 'DB creada y sembrada:' : 'DB ya existía:', DB_PATH);
  const products = all(db, 'SELECT id, name, price FROM products');
  console.log('Productos:', products.length);
  db.close();
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { openDb, persist, migrate, seed, all, get, run, DB_PATH };
