const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');

const DB_DIR = path.join(__dirname);
const DB_PATH = path.join(DB_DIR, 'db.json');

let db;

function getDB() {
  if (!db) {
    const adapter = new FileSync(DB_PATH);
    db = low(adapter);

    // Set defaults
    db.defaults({
      users: [],
      complaints: [],
      attachments: [],
      complaint_logs: [],
      notifications: [],
      _counters: { complaints: 0 },
    }).write();
  }
  return db;
}

function initDB() {
  const db = getDB();

  // Seed default admin if not exists
  const adminExists = db.get('users').find({ email: 'admin@cms.com' }).value();
  if (!adminExists) {
    const now = new Date().toISOString();

    db.get('users').push({
      id: 1,
      uuid: uuidv4(),
      name: 'System Admin',
      email: 'admin@cms.com',
      password: bcrypt.hashSync('admin123', 10),
      role: 'admin',
      created_at: now,
      updated_at: now,
    }).write();

    db.get('users').push({
      id: 2,
      uuid: uuidv4(),
      name: 'Support Staff',
      email: 'staff@cms.com',
      password: bcrypt.hashSync('staff123', 10),
      role: 'staff',
      created_at: now,
      updated_at: now,
    }).write();

    console.log('Default accounts created:');
    console.log('  Admin: admin@cms.com / admin123');
    console.log('  Staff: staff@cms.com / staff123');
  }

  console.log('Database initialized at', DB_PATH);
}

// Helper: get next auto-increment ID for a collection
function nextId(collection) {
  const db = getDB();
  const items = db.get(collection).value();
  if (!items || items.length === 0) return 1;
  return Math.max(...items.map(i => i.id || 0)) + 1;
}

// Helper: get next complaint number
function nextComplaintNumber() {
  const db = getDB();
  const count = db.get('complaints').value().length + 1;
  return count;
}

module.exports = { getDB, initDB, nextId, nextComplaintNumber };
