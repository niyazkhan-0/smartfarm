const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const { verifyToken } = require("../middleware/verifyToken");

const router = express.Router();
const SALT_ROUNDS = 10;

function sanitizeUser(row) {
  return {
    user_id: row.user_id,
    user_name: row.user_name,
    email: row.email,
    phone_number: row.phone_number ?? null,
    role: row.role,
  };
}

/**
 * POST /api/auth/signup
 * Body: { user_name, email, password, phone_number? }
 * Returns: { user, token } for immediate use (optional auto sign-in).
 */
router.post("/signup", async (req, res) => {
  try {
    const { user_name, email, password, phone_number } = req.body || {};

    if (!user_name?.trim()) {
      return res.status(400).json({ error: "user_name is required" });
    }
    if (!email?.trim()) {
      return res.status(400).json({ error: "email is required" });
    }
    if (!password) {
      return res.status(400).json({ error: "password is required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "password must be at least 6 characters" });
    }

    const emailNorm = email.trim().toLowerCase();
    const nameNorm = user_name.trim();
    const phoneNorm = phone_number?.trim() || null;

    const [existing] = await db.query(
      "SELECT user_id FROM users WHERE email = ?",
      [emailNorm]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: "Email already registered" });
    }

    if (phoneNorm) {
      const [existingPhone] = await db.query(
        "SELECT user_id FROM users WHERE phone_number = ?",
        [phoneNorm]
      );
      if (existingPhone.length > 0) {
        return res.status(409).json({ error: "Phone number already in use" });
      }
    }

    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const user_id = require("crypto").randomUUID();

    await db.query(
      `INSERT INTO users (user_id, user_name, email, phone_number, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'user')`,
      [user_id, nameNorm, emailNorm, phoneNorm, password_hash]
    );

    const user = {
      user_id,
      user_name: nameNorm,
      email: emailNorm,
      phone_number: phoneNorm,
      role: "user",
    };

    const token = jwt.sign(
      { user_id, email: emailNorm, role: "user" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({ user, token });
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "Users table not found. Run the SQL in schema/users.sql first.",
      });
    }
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Email or phone already registered" });
    }
    console.error("Signup error:", err);
    res.status(500).json({ error: "Sign up failed" });
  }
});

/**
 * POST /api/auth/login
 * Body: { email, password }
 * Returns: { user, token }.
 */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email?.trim()) {
      return res.status(400).json({ error: "email is required" });
    }
    if (!password) {
      return res.status(400).json({ error: "password is required" });
    }

    const emailNorm = email.trim().toLowerCase();

    const [rows] = await db.query(
      "SELECT user_id, user_name, email, phone_number, password_hash, role FROM users WHERE email = ?",
      [emailNorm]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const row = rows[0];
    const match = await bcrypt.compare(password, row.password_hash);
    if (!match) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const user = sanitizeUser(row);

    const token = jwt.sign(
      { user_id: row.user_id, email: row.email, role: row.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({ user, token });
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") {
      return res.status(503).json({
        error: "Users table not found. Run the SQL in schema/users.sql first.",
      });
    }
    console.error("Login error:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

/**
 * GET /api/auth/me (optional – for protected route example)
 * Header: Authorization: Bearer <token>
 */
router.get("/me", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT user_id, user_name, email, phone_number, role FROM users WHERE user_id = ?",
      [req.user.user_id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(sanitizeUser(rows[0]));
  } catch (err) {
    console.error("Me error:", err);
    res.status(500).json({ error: "Failed to get user" });
  }
});

module.exports = router;
