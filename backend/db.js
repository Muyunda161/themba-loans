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
module.exports = db;