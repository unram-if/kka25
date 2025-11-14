// Fungsi-fungsi utama untuk setiap halaman (tanpa modules)
window.App = window.App || {};
const { getDB, run, queryAll, queryOne, TEACHER_PASSCODE } = (window.App.DB || {});

// =============== Utilitas ===============
function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function formatPercent(p) {
  if (isNaN(p)) return '0%';
  return `${Math.round(p * 100)}%`;
}

function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v);
  });
  children.forEach((c) => e.appendChild(c));
  return e;
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// =============== Session & Akses ===============
const SESSION_KEY = 'kelas_smp.session';

function setSession(sess) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
}

function getSession() {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
  catch { return null; }
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  location.href = './login.html';
}

function wireLogout() {
  const btn = document.getElementById('btn-logout');
  if (btn) btn.addEventListener('click', (e) => { e.preventDefault(); logout(); });
}

function requireLoggedIn() {
  const s = getSession();
  if (!s) { location.href = './login.html'; throw new Error('redirect'); }
  return s;
}

function requireRole(role) {
  const s = requireLoggedIn();
  if (role && s.role !== role) {
    if (s.role === 'siswa') location.href = './grades.html';
    else location.href = './index.html';
    throw new Error('forbidden');
  }
  return s;
}

// =============== Data: Siswa ===============
async function addStudent({ name, nis, className, photo }) {
  await run(
    `INSERT INTO students(name, nis, class, photo) VALUES (:name, :nis, :class, :photo)`,
    { ':name': name, ':nis': nis, ':class': className, ':photo': photo }
  );
}

async function updateStudent(id, { name, nis, className, photo }) {
  await run(
    `UPDATE students SET name=:name, nis=:nis, class=:class, photo=:photo WHERE id=:id`,
    { ':name': name, ':nis': nis, ':class': className, ':photo': photo, ':id': id }
  );
}

async function deleteStudent(id) {
  await run(`DELETE FROM students WHERE id=:id`, { ':id': id });
}

async function listStudents() {
  return queryAll(`SELECT * FROM students ORDER BY name ASC`);
}

async function getStudent(id) {
  return queryOne(`SELECT * FROM students WHERE id=:id`, { ':id': id });
}

async function getStudentByNIS(nis) {
  return queryOne(`SELECT * FROM students WHERE nis=:nis`, { ':nis': nis });
}

// =============== Data: Absensi ===============
async function upsertAttendance(date, items /* [{student_id, status}] */) {
  const db = await getDB();
  db.exec('BEGIN');
  try {
    for (const it of items) {
      const del = db.prepare(`DELETE FROM attendance WHERE student_id=? AND date=?`);
      del.bind([it.student_id, date]);
      del.step();
      del.free();

      const ins = db.prepare(`INSERT INTO attendance(student_id, date, status) VALUES (?,?,?)`);
      ins.bind([it.student_id, date, it.status]);
      ins.step();
      ins.free();
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  // Simpan setelah transaksi
  const data = db.export();
  localStorage.setItem('kelas_smp.db', (function(u8){let b='';for(let i=0;i<u8.length;i++)b+=String.fromCharCode(u8[i]);return btoa(b);} )(data));
}

async function listAttendanceByDate(date) {
  return queryAll(
    `SELECT a.*, s.name, s.nis, s.class FROM attendance a JOIN students s ON s.id=a.student_id WHERE date=:date ORDER BY s.name ASC`,
    { ':date': date }
  );
}

async function attendanceSummary() {
  const totalRows = await queryOne(`SELECT COUNT(*) as c FROM attendance`);
  const hadirRows = await queryOne(`SELECT COUNT(*) as c FROM attendance WHERE status='HADIR'`);
  const total = Number(totalRows?.c || 0);
  const hadir = Number(hadirRows?.c || 0);
  return { total, hadir, ratio: total ? hadir / total : 0 };
}

// =============== Data: Nilai ===============
async function addGrade({ student_id, type, title, score, date }) {
  await run(
    `INSERT INTO grades(student_id, type, title, score, date) VALUES (:sid,:type,:title,:score,:date)`,
    { ':sid': student_id, ':type': type, ':title': title, ':score': score, ':date': date }
  );
}

async function listGradesByStudent(student_id) {
  return queryAll(
    `SELECT * FROM grades WHERE student_id=:sid ORDER BY date DESC, id DESC`,
    { ':sid': student_id }
  );
}

async function averageGradeAll() {
  const r = await queryOne(`SELECT AVG(score) as avg FROM grades`);
  return Number(r?.avg || 0);
}

async function averageGradeByStudent(student_id) {
  const r = await queryOne(`SELECT AVG(score) as avg FROM grades WHERE student_id=:sid`, { ':sid': student_id });
  return Number(r?.avg || 0);
}

// =============== Data: Catatan ===============
async function addNote({ student_id, note, date }) {
  await run(
    `INSERT INTO notes(student_id, note, date) VALUES (:sid,:note,:date)`,
    { ':sid': student_id, ':note': note, ':date': date }
  );
}

async function listNotesByStudent(student_id) {
  return queryAll(`SELECT * FROM notes WHERE student_id=:sid ORDER BY date DESC, id DESC`, { ':sid': student_id });
}

// =============== Dashboard ===============
async function initDashboardPage() {
  // Pastikan guard & logout siap lebih dulu
  try { requireLoggedIn(); } catch { return; }
  wireLogout();
  await getDB();
  const total = await queryOne(`SELECT COUNT(*) as c FROM students`);
  const { ratio } = await attendanceSummary();
  const avgNilai = await averageGradeAll();

  document.getElementById('total-siswa').textContent = String(total?.c || 0);
  document.getElementById('avg-kehadiran').textContent = formatPercent(ratio);
  document.getElementById('avg-nilai').textContent = avgNilai.toFixed(1);
}

// =============== Halaman: Siswa ===============
async function initStudentsPage() {
  try { requireRole('guru'); } catch { return; }
  wireLogout();
  await getDB();
  const form = document.getElementById('form-siswa');
  const btnReset = document.getElementById('btn-reset');
  const tableBody = document.querySelector('#table-siswa tbody');

  async function refreshTable() {
    const rows = await listStudents();
    tableBody.innerHTML = '';
    for (const r of rows) {
      const tr = document.createElement('tr');
      const img = r.photo ? `<img class="avatar" src="${r.photo}" alt="${r.name}"/>` : '<div class="avatar"></div>';
      tr.innerHTML = `
        <td>${img}</td>
        <td>${r.name}</td>
        <td>${r.nis}</td>
        <td>${r.class}</td>
        <td>
          <button class="btn" data-edit="${r.id}">Ubah</button>
          <button class="btn danger" data-del="${r.id}">Hapus</button>
        </td>`;
      tableBody.appendChild(tr);
    }
  }

  function clearForm() {
    form.reset();
    document.getElementById('student-id').value = '';
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('student-id').value;
    const name = document.getElementById('student-name').value.trim();
    const nis = document.getElementById('student-nis').value.trim();
    const className = document.getElementById('student-class').value.trim();
    const photoFile = document.getElementById('student-photo').files[0];
    const photo = await fileToDataURL(photoFile);

    if (!name || !nis || !className) return alert('Lengkapi data siswa.');
    try {
      if (id) await updateStudent(Number(id), { name, nis, className, photo });
      else await addStudent({ name, nis, className, photo });
      clearForm();
      await refreshTable();
    } catch (err) {
      alert(`Gagal menyimpan. Pastikan NIS unik.\n${err}`);
    }
  });

  btnReset.addEventListener('click', clearForm);

  tableBody.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.matches('[data-edit]')) {
      const id = Number(t.getAttribute('data-edit'));
      const s = await getStudent(id);
      document.getElementById('student-id').value = s.id;
      document.getElementById('student-name').value = s.name;
      document.getElementById('student-nis').value = s.nis;
      document.getElementById('student-class').value = s.class;
      document.getElementById('student-photo').value = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (t.matches('[data-del]')) {
      const id = Number(t.getAttribute('data-del'));
      if (confirm('Hapus siswa ini beserta data terkait?')) {
        await deleteStudent(id);
        await refreshTable();
      }
    }
  });

  await refreshTable();
}

// =============== Halaman: Absensi ===============
async function initAttendancePage() {
  try { requireRole('guru'); } catch { return; }
  wireLogout();
  await getDB();
  const dateInput = document.getElementById('attendance-date');
  const btnLoad = document.getElementById('btn-load');
  const btnSave = document.getElementById('btn-save');
  const list = document.getElementById('attendance-list');
  const rekap = document.getElementById('rekap-hari-ini');

  dateInput.value = todayStr();

  async function renderList() {
    const date = dateInput.value;
    const students = await listStudents();
    const existing = await listAttendanceByDate(date);
    const map = new Map(existing.map((r) => [r.student_id, r.status]));

    list.innerHTML = '';
    for (const s of students) {
      const status = map.get(s.id) || 'HADIR';
      const row = el('div', { class: 'list-item' });
      const left = el('div', { class: 'left' });
      left.appendChild(el('img', { class: 'avatar', src: s.photo || '', alt: s.name }));
      left.appendChild(el('div', { html: `<div><strong>${s.name}</strong> <span class="badge">${s.class}</span></div><div class="badge">NIS ${s.nis}</div>` }));
      const right = el('div');
      right.innerHTML = `
        <label class="badge"><input type="radio" name="att-${s.id}" value="HADIR" ${status==='HADIR'?'checked':''}> Hadir</label>
        <label class="badge"><input type="radio" name="att-${s.id}" value="TIDAK" ${status==='TIDAK'?'checked':''}> Tidak Hadir</label>
      `;
      row.appendChild(left); row.appendChild(right);
      list.appendChild(row);
    }

    const hadir = [...list.querySelectorAll('input[value="HADIR"]:checked')].length;
    rekap.textContent = `Hadir: ${hadir} / ${students.length}`;
  }

  btnLoad.addEventListener('click', renderList);
  btnSave.addEventListener('click', async () => {
    const date = dateInput.value;
    const students = await listStudents();
    const items = students.map((s) => {
      const checked = document.querySelector(`input[name="att-${s.id}"]:checked`);
      const status = checked ? checked.value : 'HADIR';
      return { student_id: s.id, status };
    });
    await upsertAttendance(date, items);
    alert('Absensi tersimpan.');
    await renderList();
  });

  await renderList();
}

// =============== Halaman: Nilai ===============
async function initGradesPage() {
  try { requireLoggedIn(); } catch { return; }
  wireLogout();
  await getDB();
  const sess = getSession();
  const form = document.getElementById('form-nilai');
  const selectInput = document.getElementById('nilai-student');
  const filterSelect = document.getElementById('filter-student');
  const typeInput = document.getElementById('nilai-type');
  const titleInput = document.getElementById('nilai-title');
  const scoreInput = document.getElementById('nilai-score');
  const dateInput = document.getElementById('nilai-date');
  const tbody = document.querySelector('#table-nilai tbody');
  const avgSpan = document.getElementById('avg-student');

  dateInput.value = todayStr();

  async function loadStudentsInto(select) {
    const students = await listStudents();
    select.innerHTML = '';
    for (const s of students) {
      const opt = document.createElement('option');
      opt.value = s.id; opt.textContent = `${s.name} (${s.class})`;
      select.appendChild(opt);
    }
  }

  async function refreshTableFor(studentId) {
    const rows = await listGradesByStudent(studentId);
    tbody.innerHTML = '';
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${r.date}</td>
        <td>${r.type}</td>
        <td>${r.title}</td>
        <td>${Number(r.score).toFixed(1)}</td>`;
      tbody.appendChild(tr);
    }
    const avg = await averageGradeByStudent(studentId);
    avgSpan.textContent = isNaN(avg) ? '-' : avg.toFixed(1);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const student_id = Number(selectInput.value);
    const type = typeInput.value;
    const title = titleInput.value.trim();
    const score = Number(scoreInput.value);
    const date = dateInput.value;
    if (!student_id || !type || !title || isNaN(score)) return alert('Lengkapi data nilai.');
    await addGrade({ student_id, type, title, score, date });
    titleInput.value = '';
    scoreInput.value = '';
    await refreshTableFor(student_id);
  });

  filterSelect.addEventListener('change', async () => {
    await refreshTableFor(Number(filterSelect.value));
  });

  await loadStudentsInto(selectInput);
  await loadStudentsInto(filterSelect);
  // Batasi untuk siswa: hanya melihat datanya sendiri
  if (sess.role === 'siswa') {
    form.style.display = 'none';
    const s = await getStudent(sess.student_id);
    filterSelect.innerHTML = '';
    const opt = document.createElement('option');
    opt.value = s.id; opt.textContent = `${s.name} (${s.class})`;
    filterSelect.appendChild(opt);
    filterSelect.disabled = true;
    await refreshTableFor(s.id);
  } else {
    if (filterSelect.value) await refreshTableFor(Number(filterSelect.value));
  }
}

// =============== Halaman: Catatan + AI ===============
async function collectStudentDataForSummary(studentId) {
  const s = await getStudent(studentId);
  const grades = await listGradesByStudent(studentId);
  const notes = await listNotesByStudent(studentId);
  return { student: s, grades, notes };
}

async function generateAISummaryForStudent(studentId, apiKey, model = 'gpt-4o-mini') {
  const data = await collectStudentDataForSummary(studentId);
  const prompt = `Buat ringkasan dalam Bahasa Indonesia untuk orang tua tentang perkembangan siswa berikut. Fokus pada kekuatan, area perbaikan, dan saran singkat.
Nama: ${data.student.name} (Kelas ${data.student.class})
Nilai (jenis - judul - skor):\n${data.grades.map(g=>`${g.type} - ${g.title} - ${g.score} (${g.date})`).join('\n') || '-'}
Catatan Guru:\n${data.notes.map(n=>`(${n.date}) ${n.note}`).join('\n') || '-'}
`; 

  // Peringatan: Memanggil OpenAI dari browser akan mengekspos API key jika disimpan di kode.
  // Di contoh ini, API key diminta lewat prompt saat tombol diklik (lebih aman sedikit untuk demo).
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'Anda adalah asisten pendidikan yang ringkas dan suportif.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.2,
    }),
  });
  if (!res.ok) throw new Error(`Gagal memanggil OpenAI: ${res.status}`);
  const json = await res.json();
  const text = json.choices?.[0]?.message?.content?.trim() || '(Tidak ada keluaran)';
  return text;
}

async function initNotesPage() {
  try { requireLoggedIn(); } catch { return; }
  wireLogout();
  await getDB();
  const sess = getSession();
  const form = document.getElementById('form-note');
  const sel = document.getElementById('note-student');
  const dateInput = document.getElementById('note-date');
  const noteInput = document.getElementById('note-text');
  const filterSel = document.getElementById('filter-note-student');
  const tbody = document.querySelector('#table-notes tbody');
  const aiBtn = document.getElementById('btn-ai');
  const aiOut = document.getElementById('ai-output');

  dateInput.value = todayStr();

  async function loadStudents(select) {
    const students = await listStudents();
    select.innerHTML = '';
    for (const s of students) {
      const opt = document.createElement('option');
      opt.value = s.id; opt.textContent = `${s.name} (${s.class})`;
      select.appendChild(opt);
    }
  }

  async function refreshNotes(studentId) {
    const rows = await listNotesByStudent(studentId);
    tbody.innerHTML = '';
    for (const r of rows) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.date}</td><td>${r.note}</td>`;
      tbody.appendChild(tr);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const student_id = Number(sel.value);
    const date = dateInput.value;
    const note = noteInput.value.trim();
    if (!student_id || !note) return alert('Lengkapi catatan.');
    await addNote({ student_id, note, date });
    noteInput.value = '';
    await refreshNotes(student_id);
  });

  filterSel.addEventListener('change', async () => {
    aiOut.hidden = true; aiOut.textContent = '';
    await refreshNotes(Number(filterSel.value));
  });

  aiBtn.addEventListener('click', async () => {
    const sid = Number(filterSel.value || sel.value);
    if (!sid) return alert('Pilih siswa terlebih dahulu.');
    const apiKey = prompt('Masukkan OpenAI API Key (opsional):');
    if (!apiKey) return; // dibatalkan
    aiBtn.disabled = true; aiBtn.textContent = 'Membuat ringkasan…';
    try {
      const text = await generateAISummaryForStudent(sid, apiKey);
      aiOut.hidden = false; aiOut.textContent = text;
    } catch (e) {
      alert(e.message);
    } finally {
      aiBtn.disabled = false; aiBtn.textContent = 'Buat Ringkasan Otomatis (Opsional)';
    }
  });

  await loadStudents(sel);
  await loadStudents(filterSel);
  if (sess.role === 'siswa') {
    // Siswa hanya melihat catatan sendiri; form & AI dimatikan
    form.style.display = 'none';
    aiBtn.style.display = 'none';
    const s = await getStudent(sess.student_id);
    filterSel.innerHTML = '';
    const opt = document.createElement('option');
    opt.value = s.id; opt.textContent = `${s.name} (${s.class})`;
    filterSel.appendChild(opt);
    filterSel.disabled = true;
    await refreshNotes(s.id);
  } else {
    if (filterSel.value) await refreshNotes(Number(filterSel.value));
  }
}

// =============== Halaman: Login ===============
async function initLoginPage() {
  // Jika sudah login, arahkan ke halaman perannya (tanpa inisialisasi DB)
  const already = getSession();
  if (already) {
    location.href = already.role === 'guru' ? './index.html' : './grades.html';
    return;
  }

  const tabGuru = document.getElementById('tab-guru');
  const tabSiswa = document.getElementById('tab-siswa');
  const panelGuru = document.getElementById('panel-guru');
  const panelSiswa = document.getElementById('panel-siswa');

  function showGuru() {
    panelGuru.hidden = false; panelSiswa.hidden = true;
    tabGuru.classList.add('primary'); tabSiswa.classList.remove('primary');
  }
  function showSiswa() {
    panelGuru.hidden = true; panelSiswa.hidden = false;
    tabGuru.classList.remove('primary'); tabSiswa.classList.add('primary');
  }
  tabGuru.addEventListener('click', showGuru);
  tabSiswa.addEventListener('click', showSiswa);

  // Guru login
  const formGuru = document.getElementById('form-guru');
  formGuru.addEventListener('submit', (e) => {
    e.preventDefault();
    const pass = document.getElementById('guru-passcode').value;
    if (pass === TEACHER_PASSCODE) {
      setSession({ role: 'guru' });
      location.href = './index.html';
    } else {
      alert('Kode akses salah.');
    }
  });

  // Siswa login
  const formSiswa = document.getElementById('form-siswa-login');
  formSiswa.addEventListener('submit', async (e) => {
    e.preventDefault();
    await getDB(); // DB dibutuhkan saat cek NIS
    const nis = document.getElementById('login-nis').value.trim();
    if (!nis) return;
    const s = await getStudentByNIS(nis);
    if (!s) return alert('NIS tidak ditemukan.');
    setSession({ role: 'siswa', student_id: s.id });
    location.href = './grades.html';
  });
}

// Expose init functions ke global agar dipanggil dari HTML tanpa module
window.initDashboardPage = initDashboardPage;
window.initStudentsPage = initStudentsPage;
window.initAttendancePage = initAttendancePage;
window.initGradesPage = initGradesPage;
window.initNotesPage = initNotesPage;
window.initLoginPage = initLoginPage;
