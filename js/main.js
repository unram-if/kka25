// main.js
// Semua logika aplikasi: inisialisasi DB SQLite in-memory dengan sql.js, CRUD sederhana,
// dan fungsi utilitas untuk setiap halaman.

const state = {
  db: null,
  ready: false,
};

// Inisialisasi database dan buat tabel jika belum ada.
async function initDatabase() {
  const SQL = await AppConfig.loadSqlJs();
  let db;
  const saved = localStorage.getItem(AppConfig.STORAGE_KEY);
  if (saved) {
    const u8 = Uint8Array.from(atob(saved), c => c.charCodeAt(0));
    db = new SQL.Database(u8);
  } else {
    db = new SQL.Database();
  }
  // Buat skema tabel (id autoincrement sederhana pakai INTEGER PRIMARY KEY).
  db.run(`CREATE TABLE IF NOT EXISTS students (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nis TEXT UNIQUE,
            nama TEXT,
            kelas TEXT,
            foto TEXT
          );`);
  db.run(`CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tanggal TEXT,
            student_id INTEGER,
            hadir INTEGER,
            FOREIGN KEY(student_id) REFERENCES students(id)
          );`);
  db.run(`CREATE TABLE IF NOT EXISTS grades (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER,
            jenis TEXT,
            mapel TEXT,
            nilai REAL,
            FOREIGN KEY(student_id) REFERENCES students(id)
          );`);
  db.run(`CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER,
            tanggal TEXT,
            catatan TEXT,
            FOREIGN KEY(student_id) REFERENCES students(id)
          );`);
  state.db = db;
  state.ready = true;
  refreshPageSpecific();
}

function persistDb() {
  if (!state.db) return;
  const data = state.db.export();
  const b64 = btoa(String.fromCharCode(...data));
  localStorage.setItem(AppConfig.STORAGE_KEY, b64);
}

// ---- CRUD STUDENTS ----
function addOrUpdateStudent({ id, nis, nama, kelas, foto }) {
  if (id) {
    state.db.run(`UPDATE students SET nis=?, nama=?, kelas=?, foto=? WHERE id=?`, [nis, nama, kelas, foto, id]);
  } else {
    state.db.run(`INSERT INTO students (nis, nama, kelas, foto) VALUES (?,?,?,?)`, [nis, nama, kelas, foto]);
  }
  persistDb();
  loadStudentsTable();
  loadStudentSelects();
}

function deleteStudent(id) {
  state.db.run(`DELETE FROM students WHERE id=?`, [id]);
  persistDb();
  loadStudentsTable();
  loadStudentSelects();
}

function getAllStudents() {
  const res = state.db.exec(`SELECT * FROM students ORDER BY nama ASC`);
  if (res.length === 0) return [];
  const cols = res[0].columns; const values = res[0].values;
  return values.map(v => Object.fromEntries(v.map((val, i) => [cols[i], val])));
}

// ---- ATTENDANCE ----
function saveAttendance(tanggal, hadirMap) {
  // hadirMap: { student_id: boolean }
  Object.entries(hadirMap).forEach(([sid, hadir]) => {
    state.db.run(`INSERT INTO attendance (tanggal, student_id, hadir) VALUES (?,?,?)`, [tanggal, sid, hadir ? 1 : 0]);
  });
  persistDb();
}

function getAttendanceByDate(tanggal) {
  const res = state.db.exec(`SELECT s.nis, s.nama, a.hadir FROM attendance a JOIN students s ON s.id=a.student_id WHERE a.tanggal=?`, [tanggal]);
  if (res.length === 0) return [];
  const cols = res[0].columns; const values = res[0].values;
  return values.map(v => Object.fromEntries(v.map((val, i) => [cols[i], val])));
}

function getAttendanceStats() {
  const res = state.db.exec(`SELECT COUNT(*) AS total, SUM(hadir) AS hadir FROM attendance`);
  if (res.length === 0) return 0;
  const total = res[0].values[0][0];
  const hadir = res[0].values[0][1] || 0;
  if (total === 0) return 0;
  return ((hadir / total) * 100).toFixed(1);
}

// ---- GRADES ----
function addGrade({ student_id, jenis, mapel, nilai }) {
  state.db.run(`INSERT INTO grades (student_id, jenis, mapel, nilai) VALUES (?,?,?,?)`, [student_id, jenis, mapel, nilai]);
  persistDb();
  loadGradesTable();
  updateDashboardStats();
}

function getAllGrades() {
  const res = state.db.exec(`SELECT g.id, s.nama, g.jenis, g.mapel, g.nilai FROM grades g JOIN students s ON s.id=g.student_id ORDER BY g.id DESC`);
  if (res.length === 0) return [];
  const cols = res[0].columns; const values = res[0].values;
  return values.map(v => Object.fromEntries(v.map((val, i) => [cols[i], val])));
}

function getAverageGrade() {
  const res = state.db.exec(`SELECT AVG(nilai) as avg FROM grades`);
  if (res.length === 0) return 0;
  const avg = res[0].values[0][0];
  return avg ? avg.toFixed(1) : 0;
}

// ---- NOTES ----
function addNote({ student_id, tanggal, catatan }) {
  state.db.run(`INSERT INTO notes (student_id, tanggal, catatan) VALUES (?,?,?)`, [student_id, tanggal, catatan]);
  persistDb();
  loadNotesTable();
}

function getAllNotes() {
  const res = state.db.exec(`SELECT n.id, s.nama, n.tanggal, n.catatan FROM notes n JOIN students s ON s.id=n.student_id ORDER BY n.id DESC`);
  if (res.length === 0) return [];
  const cols = res[0].columns; const values = res[0].values;
  return values.map(v => Object.fromEntries(v.map((val, i) => [cols[i], val])));
}

// ---- AI Summary (OpenAI) ----
async function generateAISummary(apiKey, studentName) {
  // Ambil nilai dan catatan siswa tertentu.
  const grades = getAllGrades().filter(g => g.nama === studentName);
  const notes = getAllNotes().filter(n => n.nama === studentName);
  const gradeText = grades.map(g => `${g.jenis} ${g.mapel}: ${g.nilai}`).join('; ');
  const notesText = notes.map(n => `${n.tanggal}: ${n.catatan}`).join('\n');
  const prompt = `Buat ringkasan perkembangan untuk siswa bernama ${studentName}. Nilai: ${gradeText}. Catatan: ${notesText}. Gunakan bahasa Indonesia singkat dan positif.`;

  // Contoh pemanggilan OpenAI API (model gpt-4o-mini). User harus memasukkan API Key.
  try {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7
      })
    });
    if (!resp.ok) throw new Error('Gagal memanggil API');
    const data = await resp.json();
    return data.choices?.[0]?.message?.content || 'Tidak ada ringkasan.';
  } catch (e) {
    return 'Terjadi kesalahan: ' + e.message;
  }
}

// ---- UI Helpers ----
function loadStudentsTable() {
  const tbody = document.getElementById('tblStudentsBody');
  if (!tbody) return;
  const students = getAllStudents();
  tbody.innerHTML = students.map(s => `<tr>
    <td>${s.nis}</td><td>${s.nama}</td><td>${s.kelas}</td><td>${s.foto ? `<img src='${s.foto}' alt='foto' style='width:40px;height:40px;object-fit:cover;border-radius:50%;'/>` : '-'}</td>
    <td>
      <button data-edit='${s.id}'>Edit</button>
      <button data-del='${s.id}' class='danger'>Hapus</button>
    </td>
  </tr>`).join('');
  tbody.querySelectorAll('button[data-edit]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-edit');
      const st = students.find(x => x.id == id);
      document.getElementById('studentId').value = st.id;
      document.getElementById('studentNama').value = st.nama;
      document.getElementById('studentNis').value = st.nis;
      document.getElementById('studentKelas').value = st.kelas;
      document.getElementById('studentFoto').value = st.foto || '';
    };
  });
  tbody.querySelectorAll('button[data-del]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-del');
      if (confirm('Hapus siswa ini?')) deleteStudent(id);
    };
  });
}

function loadStudentSelects() {
  const selects = ['gradeStudent', 'noteStudent', 'summaryStudent'];
  const students = getAllStudents();
  selects.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '<option value="">--Pilih--</option>' + students.map(s => `<option value='${s.id}'>${s.nama}</option>`).join('');
  });
}

function loadGradesTable() {
  const tbody = document.getElementById('tblGradesBody');
  if (!tbody) return;
  const grades = getAllGrades();
  tbody.innerHTML = grades.map(g => `<tr><td>${g.nama}</td><td>${g.jenis}</td><td>${g.mapel}</td><td>${g.nilai}</td></tr>`).join('');
  const avgAll = document.getElementById('avgAll');
  if (avgAll) avgAll.textContent = getAverageGrade();
}

function loadNotesTable() {
  const tbody = document.getElementById('tblNotesBody');
  if (!tbody) return;
  const notes = getAllNotes();
  tbody.innerHTML = notes.map(n => `<tr><td>${n.nama}</td><td>${n.tanggal}</td><td>${n.catatan}</td></tr>`).join('');
}

function loadAttendanceForm() {
  const container = document.getElementById('absenDaftar');
  if (!container) return;
  const students = getAllStudents();
  container.innerHTML = students.map(s => `<label style='display:block;margin:4px 0;'>
    <input type='checkbox' data-sid='${s.id}' /> ${s.nama} (${s.nis})
  </label>`).join('');
}

function loadAttendanceRekap(tanggal) {
  const tbody = document.getElementById('tblRekapBody');
  if (!tbody) return;
  const rows = getAttendanceByDate(tanggal);
  tbody.innerHTML = rows.map(r => `<tr><td>${r.nis}</td><td>${r.nama}</td><td>${r.hadir ? 'Hadir' : 'Tidak'}</td></tr>`).join('');
}

function updateDashboardStats() {
  const totEl = document.getElementById('statTotalSiswa');
  if (totEl) totEl.textContent = getAllStudents().length;
  const hadirEl = document.getElementById('statRataHadir');
  if (hadirEl) hadirEl.textContent = getAttendanceStats();
  const nilaiEl = document.getElementById('statRataNilai');
  if (nilaiEl) nilaiEl.textContent = getAverageGrade();
}

// ---- Page wiring ----
function refreshPageSpecific() {
  loadStudentSelects();
  loadStudentsTable();
  loadGradesTable();
  loadNotesTable();
  loadAttendanceForm();
  updateDashboardStats();
  // Event listeners per halaman
  const formStudent = document.getElementById('formStudent');
  if (formStudent) {
    formStudent.onsubmit = e => {
      e.preventDefault();
      addOrUpdateStudent({
        id: document.getElementById('studentId').value || null,
        nama: document.getElementById('studentNama').value.trim(),
        nis: document.getElementById('studentNis').value.trim(),
        kelas: document.getElementById('studentKelas').value.trim(),
        foto: document.getElementById('studentFoto').value.trim(),
      });
      formStudent.reset();
      document.getElementById('studentId').value = '';
    };
    const btnReset = document.getElementById('btnReset');
    btnReset.onclick = () => { formStudent.reset(); document.getElementById('studentId').value=''; };
  }
  const formGrade = document.getElementById('formGrade');
  if (formGrade) {
    formGrade.onsubmit = e => {
      e.preventDefault();
      addGrade({
        student_id: document.getElementById('gradeStudent').value,
        jenis: document.getElementById('gradeJenis').value,
        mapel: document.getElementById('gradeMapel').value.trim(),
        nilai: parseFloat(document.getElementById('gradeNilai').value)
      });
      formGrade.reset();
    };
  }
  const formNote = document.getElementById('formNote');
  if (formNote) {
    formNote.onsubmit = e => {
      e.preventDefault();
      addNote({
        student_id: document.getElementById('noteStudent').value,
        tanggal: document.getElementById('noteTanggal').value,
        catatan: document.getElementById('noteText').value.trim()
      });
      formNote.reset();
    };
  }
  const btnSimpanAbsensi = document.getElementById('btnSimpanAbsensi');
  if (btnSimpanAbsensi) {
    btnSimpanAbsensi.onclick = () => {
      const tanggal = document.getElementById('absenTanggal').value;
      if (!tanggal) return alert('Pilih tanggal dulu');
      const checkboxes = document.querySelectorAll('#absenDaftar input[type=checkbox]');
      const hadirMap = {};
      checkboxes.forEach(cb => { hadirMap[cb.getAttribute('data-sid')] = cb.checked; });
      saveAttendance(tanggal, hadirMap);
      alert('Absensi tersimpan');
      updateDashboardStats();
    };
  }
  const btnLihatRekap = document.getElementById('btnLihatRekap');
  if (btnLihatRekap) {
    btnLihatRekap.onclick = () => {
      const tanggal = document.getElementById('rekapTanggal').value;
      if (!tanggal) return alert('Isi tanggal');
      loadAttendanceRekap(tanggal);
    };
  }
  const btnGenerateSummary = document.getElementById('btnGenerateSummary');
  if (btnGenerateSummary) {
    btnGenerateSummary.onclick = async () => {
      const keyInput = document.getElementById('openaiKey');
      const studentSel = document.getElementById('summaryStudent');
      const resultBox = document.getElementById('summaryResult');
      if (keyInput && studentSel && resultBox) {
        const apiKey = keyInput.value.trim();
        const studentId = studentSel.value;
        if (!apiKey) return alert('Masukkan API Key.');
        if (!studentId) return alert('Pilih siswa.');
        const studentName = getAllStudents().find(s => s.id == studentId)?.nama;
        resultBox.value = 'Menghasilkan ringkasan...';
        const summary = await generateAISummary(apiKey, studentName);
        resultBox.value = summary;
      } else {
        // fallback di dashboard: ringkasan seluruh siswa
        const apiKey = prompt('Masukkan API Key OpenAI (opsional):');
        if (!apiKey) return;
        const all = getAllStudents();
        const namaList = all.map(s => s.nama).join(', ');
        const summary = await generateAISummary(apiKey, namaList);
        document.getElementById('summaryResult').value = summary;
      }
    };
  }
}

// Jalankan inisialisasi saat DOM siap.
document.addEventListener('DOMContentLoaded', initDatabase);