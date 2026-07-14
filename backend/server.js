const express = require("express");
const cors = require("cors");
const db = require("./db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "themba-dev-secret-change-this-later";

app.use(cors());
app.use(express.json());

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function isPositiveNumber(value) {
  const n = Number(value);
  return !isNaN(n) && n > 0;
}

// middleware: checks the request has a valid token AND that user is an admin
function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing or invalid authorization header." });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(decoded.userId);
    if (!user || !user.isAdmin) {
      return res.status(403).json({ error: "Admin access required." });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

app.get("/", (req, res) => {
  res.send("Themba Loans backend is running.");
});

// ---------- loan application ----------
app.post("/api/apply", (req, res) => {
  const { fullName, nrc, email, phone, loanType, loanAmount, loanTerm, income, purpose } = req.body;

  const errors = [];
  if (!isNonEmptyString(fullName)) errors.push("Full name is required.");
  if (!isNonEmptyString(nrc)) errors.push("NRC number is required.");
  if (!isValidEmail(email)) errors.push("A valid email is required.");
  if (!isNonEmptyString(phone)) errors.push("Phone number is required.");
  if (!isPositiveNumber(loanAmount)) errors.push("Loan amount must be a positive number.");
  if (!isPositiveNumber(loanTerm)) errors.push("Loan term must be a positive number.");
  if (income !== undefined && income !== "" && !isPositiveNumber(income)) {
    errors.push("Income must be a positive number if provided.");
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: "Please fix the following:", details: errors });
  }

  const submittedAt = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO applications (fullName, nrc, email, phone, loanType, loanAmount, loanTerm, income, purpose, submittedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(fullName, nrc, email, phone, loanType, loanAmount, loanTerm, income, purpose, submittedAt);

  console.log("Saved application, id:", result.lastInsertRowid);
  res.status(201).json({ message: "Application received", id: result.lastInsertRowid });
});

// ---------- contact form ----------
app.post("/api/contact", (req, res) => {
  const { name, email, phone, subject, message } = req.body;

  const errors = [];
  if (!isNonEmptyString(name)) errors.push("Name is required.");
  if (!isValidEmail(email)) errors.push("A valid email is required.");
  if (!isNonEmptyString(phone)) errors.push("Phone number is required.");
  if (!isNonEmptyString(message)) errors.push("Message cannot be empty.");

  if (errors.length > 0) {
    return res.status(400).json({ error: "Please fix the following:", details: errors });
  }

  const submittedAt = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO messages (name, email, phone, subject, message, submittedAt)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const result = stmt.run(name, email, phone, subject, message, submittedAt);

  console.log("Saved message, id:", result.lastInsertRowid);
  res.status(201).json({ message: "Message received", id: result.lastInsertRowid });
});

// ---------- admin-only: view all applications ----------
app.get("/api/admin/applications", requireAdmin, (req, res) => {
  const rows = db.
  prepare("SELECT * FROM applications ORDER BY id DESC").all();
  res.json(rows);
});

// ---------- admin-only: view all contact messages ----------
app.get("/api/admin/messages", requireAdmin, (req, res) => {
  const rows = db.prepare("SELECT * FROM messages ORDER BY id DESC").all();
  res.json(rows);
});

// ---------- signup ----------
app.post("/api/signup", async (req, res) => {
  const { fullName, email, password } = req.body;

  const errors = [];
  if (!isNonEmptyString(fullName)) errors.push("Full name is required.");
  if (!isValidEmail(email)) errors.push("A valid email is required.");
  if (!isNonEmptyString(password) || password.length < 6) {
    errors.push("Password must be at least 6 characters.");
  }

  if (errors.length > 0) {
    return res.status(400).json({ error: "Please fix the following:", details: errors });
  }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (existing) {
    return res.status(409).json({ error: "An account with that email already exists." });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const createdAt = new Date().toISOString();

  const stmt = db.prepare(`
    INSERT INTO users (fullName, email, passwordHash, createdAt)
    VALUES (?, ?, ?, ?)
  `);
  const result = stmt.run(fullName, email, passwordHash, createdAt);

  const token = jwt.sign({ userId: result.lastInsertRowid }, JWT_SECRET, { expiresIn: "7d" });
  res.status(201).json({ message: "Account created", token, fullName, isAdmin: false });
});

// ---------- login ----------
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  if (!isValidEmail(email) || !isNonEmptyString(password)) {
    return res.status(400).json({ error: "Email and password are required." });
  }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user) {
    return res.status(401).json({ error: "Incorrect email or password." });
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    return res.status(401).json({ error: "Incorrect email or password." });
  }

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: "7d" });
  res.json({ message: "Logged in", token, fullName: user.fullName, isAdmin: !!user.isAdmin });
});

app.post("/api/make-admin-once", (req, res) => {
  const { email, secret } = req.body;
  if (secret !== "temp-setup-key-9284") {
    return res.status(403).json({ error: "Wrong secret" });
  }
  const result = db.prepare("UPDATE users SET isAdmin = 1 WHERE email = ?").run(email);
  if (result.changes === 0) {
    return res.status(404).json({ error: "No user with that email" });
  }
  res.json({ message: `${email} is now admin` });
});
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});