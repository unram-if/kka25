# Aplikasi Pengelolaan Kelas SMP (Sederhana)

Aplikasi web statis untuk membantu guru SMP mengelola data siswa, absensi, nilai, dan catatan perilaku tanpa server backend kompleks. Semua berjalan di browser menggunakan **HTML, CSS, JavaScript murni** serta database **SQLite in-memory (sql.js)** yang dipersistensikan ke `localStorage`.

## Fitur Utama
- Dashboard: total siswa, rata-rata kehadiran, rata-rata nilai.
- Manajemen Siswa: tambah, edit, hapus.
- Absensi: simpan kehadiran per tanggal dan lihat rekap.
- Nilai: input nilai tugas/ujian/proyek dan hitung rata-rata.
- Catatan Guru: simpan catatan perkembangan/perilaku.
- Ringkasan AI (Opsional): panggil OpenAI API untuk membuat ringkasan individual.

## Struktur Folder
```
index.html
students.html
attendance.html
grades.html
notes.html
css/style.css
js/config.js
js/main.js
README.md
```

## Cara Menjalankan
Tidak perlu server. Cukup buka `index.html` (double click atau drag ke tab browser). Pastikan koneksi internet pertama kali untuk memuat library sql.js dari CDN.

## Cara Kerja Database
- Menggunakan **sql.js** (SQLite versi WebAssembly) di memori.
- Setiap perubahan (CRUD) akan diekspor jadi binary dan disimpan base64 di `localStorage` dengan key `db_kelas_smp_persist`.
- Data hilang bila cache/LocalStorage dihapus atau ganti browser/perangkat.

## OpenAI Ringkasan (Opsional)
1. Buka halaman `notes.html`.
2. Masukkan API Key (format `sk-...`).
3. Pilih siswa dan klik `Buat Ringkasan`.
4. Aplikasi mengirim permintaan ke endpoint Chat Completions dan menampilkan hasil.

> Catatan: Penyimpanan API Key di browser memiliki risiko. Untuk produksi, gunakan backend atau proxy sederhana agar key tidak diekspos.

## Batasan & Pertimbangan
- Autentikasi pengguna belum ada (siapa saja yang membuka file dapat melihat data selama masih di localStorage yang sama).
- Tidak ada sinkronisasi antar perangkat.
- File foto siswa hanya tersimpan sebagai URL (tidak diunggah).
- Ringkasan AI optional: dapat diabaikan bila tidak ingin menggunakan API.

## Alur Singkat untuk Guru
1. Buka `students.html` dan tambahkan semua siswa.
2. Gunakan `attendance.html` setiap hari untuk tandai kehadiran.
3. Masukkan nilai di `grades.html` setelah tugas/ujian.
4. Catat perilaku/perkembangan di `notes.html`.
5. Lihat ringkasan umum di `index.html`.
6. (Opsional) Buat ringkasan otomatis untuk siswa tertentu di `notes.html`.

## Lisensi
Contoh ini bebas dimodifikasi untuk kebutuhan pembelajaran. Tidak mengandung framework besar.
