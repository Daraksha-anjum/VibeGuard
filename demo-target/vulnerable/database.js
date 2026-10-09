const { DatabaseSync } = require('node:sqlite');
const path = require('node:path');
const fs = require('node:fs');

function initDatabase(dbPath) {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);

  // Create Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL
    );
  `);

  // Create Notes table
  db.exec(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      is_private INTEGER DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (owner_id) REFERENCES users (id)
    );
  `);

  // Clear existing records to ensure deterministic seed state
  db.exec(`DELETE FROM notes;`);
  db.exec(`DELETE FROM users;`);

  // Seed Users
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, password, full_name, email)
    VALUES (?, ?, ?, ?, ?);
  `);

  insertUser.run(1, 'alice', 'password123', 'Alice Vance', 'alice@vibeguard-demo.internal');
  insertUser.run(2, 'bob', 'password123', 'Bob Sterling', 'bob@vibeguard-demo.internal');

  // Seed Notes
  const insertNote = db.prepare(`
    INSERT INTO notes (id, owner_id, title, content, is_private, created_at)
    VALUES (?, ?, ?, ?, ?, ?);
  `);

  // Alice's Note (ID 1)
  insertNote.run(
    1,
    1,
    "Alice's Project Roadmap",
    "Sprint 4 milestones and launch schedule for Q2.",
    1,
    '2026-03-01T10:00:00Z'
  );

  // Bob's Confidential Note (ID 2) - HERO IDOR TARGET with unique deterministic marker
  insertNote.run(
    2,
    2,
    "Bob's Confidential Security Audits",
    "CONFIDENTIAL: BOB_SECRET_NOTE_NEXORA_2026 - Production database encryption keys and emergency recovery procedures.",
    1,
    '2026-03-02T11:30:00Z'
  );

  console.log('[DemoDB] Seeded Alice (User 1) and Bob (User 2) with deterministic marker.');
  return db;
}

module.exports = { initDatabase };
