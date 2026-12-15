// Operator-only CLI: attach a store to an existing merchant account.
// Usage: node src/assign-store.js <merchant-phone> <store-id>
import "dotenv/config";
import { db } from "./db.js";

const [phone, rawStoreId] = process.argv.slice(2);
const storeId = Number(rawStoreId);
if (!/^01[0125][0-9]{8}$/.test(phone || "") || !Number.isSafeInteger(storeId) || storeId < 1) {
  console.error("Usage: node src/assign-store.js <merchant-phone> <store-id>");
  process.exit(1);
}
const merchant = db.prepare("SELECT id,name FROM users WHERE phone=? AND role='merchant'").get(phone);
if (!merchant) {
  console.error("Merchant account not found. Create it first with src/create-user.js.");
  process.exit(1);
}
const store = db.prepare("SELECT id,name FROM stores WHERE id=?").get(storeId);
if (!store) {
  console.error("Store not found.");
  process.exit(1);
}
db.prepare("UPDATE stores SET merchant_id=? WHERE id=?").run(merchant.id, storeId);
console.log(`Assigned store "${store.name}" (id=${store.id}) to merchant "${merchant.name}" (id=${merchant.id}).`);
