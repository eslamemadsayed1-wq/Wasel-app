import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import { db } from "./db.js";
import { signToken, requireAuth } from "./auth.js";

const app = express();
const PORT = Number(process.env.PORT || 4000);
if (process.env.NODE_ENV === "production" && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error("Production startup blocked: JWT_SECRET must be at least 32 characters.");
}
app.disable("x-powered-by");
app.use(express.json({ limit: "256kb" }));

const allowedOrigins = (process.env.CLIENT_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || process.env.NODE_ENV !== "production" || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin not allowed"));
  },
  methods: ["GET", "POST", "PATCH", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "wassel-api", time: new Date().toISOString() }));

app.post("/api/auth/register", (req, res) => {
  const { name, phone, password } = req.body || {};
  if (typeof name !== "string" || name.trim().length < 2 || !/^01[0125][0-9]{8}$/.test(phone || "") || typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ error: "أدخل الاسم ورقم موبايل مصري وكلمة مرور 8 أحرف على الأقل" });
  }
  try {
    const hash = bcrypt.hashSync(password, 12);
    const result = db.prepare("INSERT INTO users(name,phone,password_hash,role) VALUES(?,?,?,'customer')").run(name.trim(), phone, hash);
    const user = db.prepare("SELECT id,name,phone,role FROM users WHERE id=?").get(result.lastInsertRowid);
    return res.status(201).json({ user, token: signToken(user) });
  } catch {
    return res.status(409).json({ error: "رقم الموبايل مسجل بالفعل" });
  }
});

app.post("/api/auth/login", (req, res) => {
  const { phone, password } = req.body || {};
  if (typeof phone !== "string" || typeof password !== "string") return res.status(400).json({ error: "أدخل رقم الموبايل وكلمة المرور" });
  const row = db.prepare("SELECT * FROM users WHERE phone=?").get(phone);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) return res.status(401).json({ error: "بيانات الدخول غير صحيحة" });
  const user = { id: row.id, name: row.name, phone: row.phone, role: row.role };
  return res.json({ user, token: signToken(user) });
});

app.get("/api/stores", (_req, res) => {
  const stores = db.prepare("SELECT id,name,category,description,delivery_fee,eta,rating FROM stores WHERE active=1 ORDER BY rating DESC,id").all();
  res.json({ stores });
});
app.get("/api/stores/:id/products", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id)) return res.status(400).json({ error: "معرف المتجر غير صحيح" });
  const products = db.prepare("SELECT id,store_id,name,description,price FROM products WHERE store_id=? AND active=1 ORDER BY id").all(id);
  res.json({ products });
});

app.post("/api/orders", requireAuth, (req, res) => {
  if (req.user.role !== "customer") return res.status(403).json({ error: "هذا الإجراء متاح للعميل فقط" });
  const { storeId, address, items, notes = "", paymentMethod = "cash" } = req.body || {};
  if (!Number.isSafeInteger(Number(storeId)) || typeof address !== "string" || address.trim().length < 5 ||
      !Array.isArray(items) || items.length < 1 || items.length > 40 || !["cash","card"].includes(paymentMethod)) {
    return res.status(400).json({ error: "بيانات الطلب غير مكتملة" });
  }
  const store = db.prepare("SELECT id,delivery_fee FROM stores WHERE id=? AND active=1").get(Number(storeId));
  if (!store) return res.status(404).json({ error: "المتجر غير موجود" });
  const getProduct = db.prepare("SELECT id,name,price FROM products WHERE id=? AND store_id=? AND active=1");
  const lines = [];
  let subtotal = 0;
  for (const item of items) {
    const product = getProduct.get(Number(item.productId), store.id);
    const quantity = Number(item.quantity);
    if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50) return res.status(400).json({ error: "يوجد منتج أو كمية غير صحيحة" });
    subtotal += product.price * quantity;
    lines.push({ product, quantity });
  }
  const deliveryFee = Number(store.delivery_fee);
  const total = Number((subtotal + deliveryFee).toFixed(2));
  const create = db.transaction(() => {
    const result = db.prepare(`INSERT INTO orders(customer_id,store_id,address,subtotal,delivery_fee,total,notes,payment_method,payment_status)
      VALUES(?,?,?,?,?,?,?,?,?)`).run(Number(req.user.sub), store.id, address.trim(), subtotal, deliveryFee, total, String(notes).slice(0,500), paymentMethod, paymentMethod === "cash" ? "cash_due" : "pending");
    const insertItem = db.prepare("INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_price) VALUES(?,?,?,?,?)");
    for (const line of lines) insertItem.run(result.lastInsertRowid, line.product.id, line.product.name, line.quantity, line.product.price);
    return Number(result.lastInsertRowid);
  });
  const orderId = create();
  res.status(201).json({ order: db.prepare("SELECT * FROM orders WHERE id=?").get(orderId) });
});

app.get("/api/orders", requireAuth, (req, res) => {
  const userId = Number(req.user.sub);
  const orders = req.user.role === "admin"
    ? db.prepare("SELECT o.*,s.name AS store_name,u.name AS customer_name FROM orders o JOIN stores s ON s.id=o.store_id JOIN users u ON u.id=o.customer_id ORDER BY o.id DESC LIMIT 100").all()
    : req.user.role === "merchant"
      ? db.prepare("SELECT o.*,s.name AS store_name,u.name AS customer_name FROM orders o JOIN stores s ON s.id=o.store_id JOIN users u ON u.id=o.customer_id WHERE s.merchant_id=? ORDER BY o.id DESC LIMIT 100").all(userId)
      : req.user.role === "courier"
        ? db.prepare("SELECT o.*,s.name AS store_name FROM orders o JOIN stores s ON s.id=o.store_id WHERE o.courier_id=? OR (o.courier_id IS NULL AND o.status='pending') ORDER BY o.id DESC LIMIT 100").all(userId)
        : db.prepare("SELECT * FROM orders WHERE customer_id=? ORDER BY id DESC LIMIT 100").all(userId);
  res.json({ orders });
});

app.get("/api/admin/summary", requireAuth, (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "هذه البيانات للإدارة فقط" });
  const orders = db.prepare("SELECT COUNT(*) AS total, SUM(status='pending') AS pending, SUM(status='delivered') AS delivered, SUM(status='cancelled') AS cancelled, COALESCE(SUM(CASE WHEN status='delivered' THEN total ELSE 0 END),0) AS delivered_gmv FROM orders").get();
  const users = db.prepare("SELECT role,COUNT(*) AS count FROM users GROUP BY role").all();
  const stores = db.prepare("SELECT COUNT(*) AS count FROM stores WHERE active=1").get().count;
  res.json({ orders, users, activeStores: stores });
});

app.get("/api/admin/couriers", requireAuth, (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "قائمة المندوبين للإدارة فقط" });
  const couriers = db.prepare("SELECT id,name,phone FROM users WHERE role='courier' ORDER BY name").all();
  res.json({ couriers });
});

app.patch("/api/orders/:id/assign-courier", requireAuth, (req, res) => {
  if (req.user.role !== "admin") return res.status(403).json({ error: "الإسناد متاح للإدارة فقط" });
  const id = Number(req.params.id);
  const courierId = Number(req.body?.courierId);
  if (!Number.isSafeInteger(id) || !Number.isSafeInteger(courierId)) return res.status(400).json({ error: "بيانات الإسناد غير صحيحة" });
  const courier = db.prepare("SELECT id FROM users WHERE id=? AND role='courier'").get(courierId);
  if (!courier) return res.status(404).json({ error: "حساب المندوب غير موجود" });
  const order = db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  if (!order) return res.status(404).json({ error: "الطلب غير موجود" });
  if (!["accepted","preparing"].includes(order.status) || order.courier_id) return res.status(409).json({ error: "لا يمكن إسناد هذا الطلب في حالته الحالية" });
  db.prepare("UPDATE orders SET courier_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(courierId,id);
  res.json({ order: db.prepare("SELECT * FROM orders WHERE id=?").get(id) });
});

app.get("/api/orders/:id", requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const order = db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  if (!order) return res.status(404).json({ error: "الطلب غير موجود" });
  const merchantOwns = req.user.role === "merchant" && !!db.prepare("SELECT 1 FROM stores WHERE id=? AND merchant_id=?").get(order.store_id, Number(req.user.sub));
  const allowed = req.user.role === "admin" || merchantOwns || Number(req.user.sub) === order.customer_id || Number(req.user.sub) === order.courier_id;
  if (!allowed) return res.status(403).json({ error: "غير مصرح بعرض هذا الطلب" });
  const items = db.prepare("SELECT product_name,quantity,unit_price FROM order_items WHERE order_id=?").all(id);
  res.json({ order, items });
});

app.patch("/api/orders/:id/status", requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  const transitions = {
    customer: [],
    merchant: ["accepted","preparing"],
    courier: ["picked_up","delivered"],
    admin: ["accepted","preparing","picked_up","delivered","cancelled"]
  };
  const allowedStatuses = transitions[req.user.role] || [];
  if (!allowedStatuses.includes(status)) return res.status(403).json({ error: "غير مسموح بتغيير حالة الطلب" });
  const order = db.prepare("SELECT * FROM orders WHERE id=?").get(id);
  if (!order) return res.status(404).json({ error: "الطلب غير موجود" });
  if (req.user.role === "courier" && order.courier_id !== Number(req.user.sub)) return res.status(403).json({ error: "الطلب غير مسند إليك" });
  if (req.user.role === "merchant") {
    const ownership = db.prepare("SELECT 1 FROM stores WHERE id=? AND merchant_id=?").get(order.store_id, Number(req.user.sub));
    if (!ownership) return res.status(403).json({ error: "لا تملك صلاحية إدارة طلبات هذا المتجر" });
  }
  const nextStates = {
    pending: ["accepted","cancelled"],
    accepted: ["preparing","cancelled"],
    preparing: ["picked_up","cancelled"],
    picked_up: ["delivered"],
    delivered: [],
    cancelled: []
  };
  if (req.user.role !== "admin" && !(nextStates[order.status] || []).includes(status)) {
    return res.status(409).json({ error: "انتقال حالة الطلب غير مسموح" });
  }
  if (req.user.role === "merchant" && !["accepted","preparing"].includes(status)) {
    return res.status(403).json({ error: "المتجر يمكنه قبول الطلب أو بدء تجهيزه فقط" });
  }
  if (req.user.role === "courier" && !["picked_up","delivered"].includes(status)) {
    return res.status(403).json({ error: "المندوب يمكنه استلام الطلب أو تأكيد توصيله فقط" });
  }
  const changed = db.prepare("UPDATE orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").run(status,id);
  if (!changed.changes) return res.status(409).json({ error: "تعذر تحديث الطلب" });
  res.json({ order: db.prepare("SELECT * FROM orders WHERE id=?").get(id) });
});

app.use((err, _req, res, _next) => {
  const status = err.message === "Origin not allowed" ? 403 : 500;
  res.status(status).json({ error: status === 403 ? "الطلب من مصدر غير مسموح" : "حدث خطأ داخلي" });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Wassel API listening on port ${PORT}`);
});
