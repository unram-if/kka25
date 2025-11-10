// config.js
// Konfigurasi dasar database SQLite (in-memory via sql.js) dan storage lokal.
// Menggunakan sql.js dari CDN agar tidak perlu server backend.

const DATABASE_NAME = 'db_kelas_smp';
const STORAGE_KEY = DATABASE_NAME + '_persist';

// Memuat library sql.js secara dinamis.
// Catatan: Membutuhkan koneksi internet pertama kali (CDN). Setelah itu bisa cache.
const loadSqlJs = async () => {
  if (window.SQL) return window.SQL; // sudah ada
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.9.0/sql-wasm.js';
  document.head.appendChild(script);
  await new Promise(res => script.onload = res);
  // Inisialisasi SQL.js
  const SQL = await initSqlJs({ locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.9.0/${file}` });
  window.SQL = SQL;
  return SQL;
};

window.AppConfig = { DATABASE_NAME, STORAGE_KEY, loadSqlJs };