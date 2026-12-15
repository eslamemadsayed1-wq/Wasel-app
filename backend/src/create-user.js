// Operator-only CLI: create merchant/courier/admin accounts locally.
// Usage: node src/create-user.js <name> <Egyptian-phone> <password> <role>
import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "./db.js";

const [name, phone, password, role] = process.argv.slice(2);
if (!name || !/^01[0125][0-9]{8}$/.test(phone || "") || !password || password.length < 8 ||
    !["merchant","courier","admin"].includes(role)) {
  console.error("Usage: node src/create-user.js <name> <01xxxxxxxxx> <password-8+> <merchant|courier|admin>");
  process.exit(1);
}
try {
  const hash = bcrypt.hashSync(password, 12);
  const result = db.prepare("INSERT INTO users(name,phone,password_hash,role) VALUES(?,?,?,?)")
    .run(name, phone, hash, role);
  console.log(`Created ${role} user id=${result.lastInsertRowid}`);
} catch (e) {
  console.error("Could not create user (phone may already exist):", e.message);
  process.exit(1);
}