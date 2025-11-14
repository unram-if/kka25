// Konfigurasi SQLite lokal dengan sql.js (WASM) – berjalan 100% di browser.
// Data disimpan ke localStorage sehingga bertahan saat reload.

const DATABASE_NAME = 'kelas_smp.db';
const COLLECTION_NAME = 'siswa'; // Hanya sebagai label/konvensi
const TEACHER_PASSCODE = 'guru123'; // Ganti sesuai kebutuhan

let dbInstance = null;
let initPromise = null;

function toBase64(u8) {
  let binary = '';
  const bytes = new Uint8Array(u8);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function saveDB(db) {
  const data = db.export();
  localStorage.setItem(DATABASE_NAME, toBase64(data));
}

function loadDBBytes() {
  const b64 = localStorage.getItem(DATABASE_NAME);
  if (!b64) return null;
  try { return fromBase64(b64); } catch { return null; }
}

async function initDB() {
  if (dbInstance) return dbInstance;

  const SQL = await initSqlJs({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/sql.js@1.10.2/dist/${file}`,
  });

  const bytes = loadDBBytes();
  const db = bytes ? new SQL.Database(bytes) : new SQL.Database();

  // Buat schema bila pertama kali
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      nis TEXT NOT NULL UNIQUE,
      class TEXT NOT NULL,
      photo TEXT
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('HADIR','TIDAK')),
      UNIQUE(student_id, date),
      FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('tugas','ujian','proyek')),
      title TEXT NOT NULL,
      score REAL NOT NULL,
      date TEXT NOT NULL,
      FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      note TEXT NOT NULL,
      date TEXT NOT NULL,
      FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE
    );
  `);

  // Simpan awal jika baru
  if (!bytes) saveDB(db);

  dbInstance = db;
  return dbInstance;
}

async function getDB() {
  if (!initPromise) initPromise = initDB();
  return initPromise;
}

async function run(sql, params = {}) {
  const db = await getDB();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
  saveDB(db);
}

async function queryAll(sql, params = {}) {
  const db = await getDB();
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

async function queryOne(sql, params = {}) {
  const rows = await queryAll(sql, params);
  return rows[0] || null;
}

async function resetDB() {
  localStorage.removeItem(DATABASE_NAME);
  dbInstance = null;
  initPromise = null;
  await getDB();
}

// Expose ke global agar dapat dipakai tanpa module
window.App = window.App || {};
window.App.DB = {
  DATABASE_NAME,
  COLLECTION_NAME,
  TEACHER_PASSCODE,
  getDB,
  run,
  queryAll,
  queryOne,
  resetDB,
};
