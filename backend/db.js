const Database = require("better-sqlite3");
const db = new Database("themba.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullName TEXT,
    nrc TEXT,
    email TEXT,
    phone TEXT,
    loanType TEXT,
    loanAmount TEXT,
    loanTerm TEXT,
    income TEXT,
    purpose TEXT,
    submittedAt TEXT
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    email TEXT,
    phone TEXT,
    subject TEXT,
    message TEXT,
    submittedAt TEXT
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fullName TEXT,
    email TEXT UNIQUE,
    passwordHash TEXT,
    createdAt TEXT
  )
`);
// add isAdmin column if it doesn't already exist (safe to run every startup)
const userColumns = db.prepare("PRAGMA table_info(users)").all();
const hasIsAdmin = userColumns.some(col => col.name === "isAdmin");
if (!hasIsAdmin) {
  db.exec("ALTER TABLE users ADD COLUMN isAdmin INTEGER DEFAULT 0");
}
module.exports = db;