import jwt from "jsonwebtoken";

export function signToken(user) {
  return jwt.sign(
    { sub: String(user.id), role: user.role, phone: user.phone },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "يلزم تسجيل الدخول" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "جلسة الدخول غير صالحة" });
  }
}