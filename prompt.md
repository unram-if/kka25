# Pengelolaan Kelas
=================

## Pre-prompt
```
Buatkan saya prompt untuk membuat aplikasi pengelolaan kelas berbasis web untuk kelas SMP
```

## Prompt
```
Saya ingin membuat **aplikasi pengelolaan kelas berbasis web** untuk guru SMP menggunakan teknologi sederhana:

### 🔧 Teknologi

* **Frontend:** HTML, CSS, dan JavaScript murni (tanpa framework berat seperti React atau Vue)
* **Database:** gunakan database lokal berbasis SQLite
* Tidak menggunakan backend server kompleks; cukup JavaScript yang terhubung langsung ke database lokal

---

### 🎯 Tujuan Aplikasi

Membantu guru SMP dalam mengelola data siswa dan aktivitas kelas, meliputi:
* Daftar siswa (nama, NIS, kelas, foto opsional)
* Absensi harian
* Nilai tugas, ujian, dan proyek
* Catatan perilaku dan perkembangan siswa
* Ringkasan otomatis menggunakan AI (opsional)

---

### ⚙️ Fitur yang Diharapkan

1. **Dashboard utama**
   * Menampilkan total siswa, rata-rata kehadiran, dan rata-rata nilai
2. **Manajemen Siswa**
   * Tambah, ubah, dan hapus data siswa
   * Simpan data di database lokal SQLite
3. **Absensi**
   * Form untuk menandai hadir/tidak hadir
   * Rekap kehadiran per tanggal
4. **Nilai**
   * Input nilai tugas, ujian, proyek
   * Hitung rata-rata otomatis di sisi JavaScript
5. **Catatan Guru**
   * Catatan perilaku dan perkembangan siswa
6. **Ringkasan AI (opsional)**
   * Tombol “Buat Ringkasan Otomatis”
   * Mengirim data nilai dan catatan siswa ke API ChatGPT
   * AI menghasilkan teks seperti:

     “Rina menunjukkan peningkatan dalam pelajaran Matematika, namun masih perlu fokus pada tugas Bahasa Inggris.”

---

### 📁 Struktur Folder yang Diharapkan

/index.html           -Dashboard utama
/students.html        -Manajemen siswa
/attendance.html      -Absensi
/grades.html          -Nilai
/notes.html           -Catatan perilaku
/css/style.css        -File gaya
/js/config.js         -Konfigurasi SQLite lokal
/js/main.js           -Script utama

---

### 🗄️ Integrasi Database

* Gunakan **SQLite lokal** untuk menyimpan data langsung dari JavaScript.
* Buat contoh konfigurasi `config.js` berisi:
  * `DATABASE_NAME`
  * `COLLECTION_NAME`
* Buat contoh fungsi JavaScript untuk:
  * Menambahkan data siswa ke database
  * Membaca daftar siswa dan menampilkannya dalam tabel HTML
  * Menghapus atau memperbarui data siswa

Contoh: gunakan `fetch()` untuk memanggil endpoint Data API dengan method POST.

---

### 🧠 Fitur AI (Opsional)

* Gunakan **OpenAI API (ChatGPT)** untuk membuat laporan otomatis berdasarkan data nilai dan catatan siswa.
* Berikan contoh cara mengirim data siswa (nama, nilai, catatan) ke endpoint ChatGPT API dari JavaScript dan menampilkan hasilnya di browser.

---

### 🎨 Tampilan

* Desain minimalis, mudah dibaca, dan responsif untuk laptop maupun HP.
* Gunakan Bahasa Indonesia di semua label dan teks antarmuka.

---

### 📘 Permintaan Output

1. Berikan struktur file dan folder lengkap.
2. Tampilkan contoh kode HTML, CSS, dan JavaScript untuk tiap fitur utama.
3. Sertakan contoh konfigurasi dan penggunaan SQLite lokal.
4. Tampilkan cara menjalankan aplikasi ini langsung di browser tanpa server lokal (cukup buka file `.html`).
5. Tambahkan penjelasan singkat agar guru non-IT mudah memahami alur kerja aplikasinya.

---

Gunakan Bahasa Indonesia untuk seluruh penjelasan, komentar kode, dan teks antarmuka aplikasi.
Pastikan hasil akhirnya sederhana, ringan, dan mudah digunakan guru SMP.
```