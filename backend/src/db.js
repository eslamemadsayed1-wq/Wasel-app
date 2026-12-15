import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const file = process.env.DATABASE_FILE
  ? path.resolve(process.cwd(), process.env.DATABASE_FILE)
  : path.resolve(here, "../data/wassel.sqlite");
fs.mkdirSync(path.dirname(file), { recursive: true });

export const db = new Database(file);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','courier','merchant','admin')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS stores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  delivery_fee REAL NOT NULL DEFAULT 15,
  eta TEXT NOT NULL DEFAULT '25-35 دقيقة',
  rating REAL NOT NULL DEFAULT 4.7,
  active INTEGER NOT NULL DEFAULT 1,
  merchant_id INTEGER REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price REAL NOT NULL CHECK(price >= 0),
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  store_id INTEGER NOT NULL REFERENCES stores(id),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','accepted','preparing','picked_up','delivered','cancelled')),
  address TEXT NOT NULL,
  subtotal REAL NOT NULL,
  delivery_fee REAL NOT NULL,
  total REAL NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'cash' CHECK(payment_method IN ('cash','card')),
  payment_status TEXT NOT NULL DEFAULT 'cash_due' CHECK(payment_status IN ('cash_due','pending','paid','failed','refunded')),
  courier_id INTEGER REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS courier_earnings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  courier_id INTEGER NOT NULL REFERENCES users(id),
  amount REAL NOT NULL CHECK(amount >= 0),
  currency TEXT NOT NULL DEFAULT 'EGP',
  status TEXT NOT NULL DEFAULT 'accrued' CHECK(status IN ('accrued','paid')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TEXT
);
CREATE TABLE IF NOT EXISTS order_reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  store_rating INTEGER NOT NULL CHECK(store_rating BETWEEN 1 AND 5),
  courier_rating INTEGER CHECK(courier_rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS support_tickets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  category TEXT NOT NULL CHECK(category IN ('late','missing_item','quality','courier','payment','other')),
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved','closed')),
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS courier_locations (
  order_id INTEGER PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  courier_id INTEGER NOT NULL REFERENCES users(id),
  latitude REAL NOT NULL CHECK(latitude BETWEEN -90 AND 90),
  longitude REAL NOT NULL CHECK(longitude BETWEEN -180 AND 180),
  accuracy REAL,
  recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_price REAL NOT NULL
);
`);

function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all().map(row => row.name);
  if (!columns.includes(column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}
ensureColumn("stores", "merchant_id", "INTEGER REFERENCES users(id)");
ensureColumn("orders", "courier_id", "INTEGER REFERENCES users(id)");
ensureColumn("orders", "payment_method", "TEXT NOT NULL DEFAULT 'cash'");
ensureColumn("orders", "payment_status", "TEXT NOT NULL DEFAULT 'cash_due'");
db.exec(`
  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    provider TEXT NOT NULL DEFAULT 'paymob',
    provider_transaction_id TEXT UNIQUE,
    amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
    currency TEXT NOT NULL DEFAULT 'EGP',
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','failed','refunded')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, id DESC);
  CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status, id DESC);
  CREATE INDEX IF NOT EXISTS idx_orders_courier ON orders(courier_id, status);
  CREATE INDEX IF NOT EXISTS idx_stores_merchant ON stores(merchant_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, id DESC);
  CREATE INDEX IF NOT EXISTS idx_courier_locations_courier ON courier_locations(courier_id);
  CREATE INDEX IF NOT EXISTS idx_courier_earnings_courier ON courier_earnings(courier_id, status, id DESC);
`);

const count = db.prepare("SELECT COUNT(*) AS n FROM stores").get().n;
if (count === 0) {
  const insertStore = db.prepare("INSERT INTO stores(name,category,description,delivery_fee,eta,rating) VALUES(?,?,?,?,?,?)");
  const insertProduct = db.prepare("INSERT INTO products(store_id,name,description,price) VALUES(?,?,?,?)");
  const seed = db.transaction(() => {
    const a = insertStore.run("برجر هاوس", "مطاعم", "برجر ووجبات سريعة", 18, "25-35 دقيقة", 4.8).lastInsertRowid;
    const b = insertStore.run("بيتزا كورنر", "مطاعم", "بيتزا إيطالي", 20, "30-40 دقيقة", 4.7).lastInsertRowid;
    const c = insertStore.run("ماركت المدينة", "سوبر ماركت", "احتياجات البيت اليومية", 15, "20-30 دقيقة", 4.9).lastInsertRowid;
    insertProduct.run(a, "وجبة برجر كلاسيك", "برجر لحم وبطاطس", 95);
    insertProduct.run(a, "تشيز برجر", "برجر بالجبنة", 110);
    insertProduct.run(b, "بيتزا مارجريتا", "جبنة وموزاريلا", 130);
    insertProduct.run(c, "سلة احتياجات أساسية", "منتجات متنوعة", 150);
  });
  seed();
}
