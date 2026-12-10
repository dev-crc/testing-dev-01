// Datele sunt salvate în localStorage, deci rămân între sesiuni în același browser.
const store = {
  load(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
  },
  save(key, value) { localStorage.setItem(key, JSON.stringify(value)); },
};

let tasks = store.load('tasks');
let notes = store.load('notes');

const PRIORITIES = {
  high: { label: 'Mare', rank: 0, next: 'medium' },
  medium: { label: 'Medie', rank: 1, next: 'low' },
  low: { label: 'Mică', rank: 2, next: 'high' },
};

const $ = (sel) => document.querySelector(sel);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const dayKey = (ts) => new Date(ts).toLocaleDateString('sv'); // YYYY-MM-DD, ora locală

function deleteButton(onClick) {
  const b = document.createElement('button');
  b.className = 'delete';
  b.textContent = '×';
  b.title = 'Șterge';
  b.addEventListener('click', onClick);
  return b;
}

// ---------- Tab-uri ----------
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab, .view').forEach((el) => el.classList.remove('active'));
    btn.classList.add('active');
    $('#' + btn.dataset.view).classList.add('active');
  });
});

// ---------- Task-uri ----------
function saveTasks() {
  store.save('tasks', tasks);
  renderTasks();
  renderProgress();
}

$('#task-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#task-input').value.trim();
  if (!text) return;
  tasks.push({
    id: newId(),
    text,
    priority: $('#task-priority').value,
    done: false,
    createdAt: Date.now(),
    doneAt: null,
  });
  $('#task-input').value = '';
  saveTasks();
});

// Nefinalizate primele (după prioritate, apoi cele mai noi), apoi finalizate (cele mai recente sus).
function compareTasks(a, b) {
  if (a.done !== b.done) return a.done ? 1 : -1;
  if (a.done) return b.doneAt - a.doneAt;
  const byPriority = PRIORITIES[a.priority].rank - PRIORITIES[b.priority].rank;
  return byPriority || b.createdAt - a.createdAt;
}

function renderTasks() {
  const list = $('#task-list');
  list.replaceChildren();
  for (const t of [...tasks].sort(compareTasks)) {
    const li = document.createElement('li');
    li.className = 'item' + (t.done ? ' done' : '');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = t.done;
    cb.addEventListener('change', () => {
      t.done = cb.checked;
      t.doneAt = t.done ? Date.now() : null;
      saveTasks();
    });

    const span = document.createElement('span');
    span.className = 'text';
    span.textContent = t.text;

    const badge = document.createElement('button');
    badge.className = 'priority ' + t.priority;
    badge.textContent = PRIORITIES[t.priority].label;
    badge.title = 'Click pentru a schimba prioritatea';
    badge.addEventListener('click', () => {
      t.priority = PRIORITIES[t.priority].next;
      saveTasks();
    });

    li.append(cb, span, badge, deleteButton(() => {
      tasks = tasks.filter((x) => x.id !== t.id);
      saveTasks();
    }));
    list.append(li);
  }
  $('#task-empty').hidden = tasks.length > 0;
}

// ---------- Notițe ----------
function saveNotes() {
  store.save('notes', notes);
  renderNotes();
}

$('#note-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('#note-input').value.trim();
  if (!text) return;
  notes.unshift({ id: newId(), text, createdAt: Date.now() });
  $('#note-input').value = '';
  saveNotes();
});

let editingNoteId = null; // notița deschisă acum pentru editare

const formatDate = (ts) => new Date(ts).toLocaleString('ro-RO', { dateStyle: 'medium', timeStyle: 'short' });

function renderNotes() {
  const list = $('#note-list');
  list.replaceChildren();
  for (const n of notes) {
    const li = document.createElement('li');
    li.className = 'item note';

    if (n.id === editingNoteId) {
      const editor = noteEditor(n);
      li.append(editor);
      list.append(li);
      editor.querySelector('textarea').focus();
      continue;
    }

    const body = document.createElement('div');
    body.className = 'text';
    const p = document.createElement('p');
    p.textContent = n.text;
    const time = document.createElement('small');
    time.className = 'muted';
    time.textContent = formatDate(n.createdAt) + (n.updatedAt ? ` · editat ${formatDate(n.updatedAt)}` : '');
    body.append(p, time);

    const edit = document.createElement('button');
    edit.className = 'edit';
    edit.textContent = '✎';
    edit.title = 'Editează';
    edit.addEventListener('click', () => {
      editingNoteId = n.id;
      renderNotes();
    });

    li.append(body, edit, deleteButton(() => {
      notes = notes.filter((x) => x.id !== n.id);
      saveNotes();
    }));
    list.append(li);
  }
  $('#note-empty').hidden = notes.length > 0;
}

// Formularul de editare: Salvează păstrează textul nou, Anulează (sau Esc) renunță.
function noteEditor(n) {
  const form = document.createElement('form');
  form.className = 'note-edit';

  const area = document.createElement('textarea');
  area.className = 'field';
  area.rows = 3;
  area.required = true;
  area.value = n.text;

  const cancelEdit = () => {
    editingNoteId = null;
    renderNotes();
  };
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancelEdit();
  });

  const save = document.createElement('button');
  save.type = 'submit';
  save.textContent = 'Salvează';

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'secondary';
  cancel.textContent = 'Anulează';
  cancel.addEventListener('click', cancelEdit);

  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(cancel, save);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = area.value.trim();
    if (!text) return;
    if (text !== n.text) {
      n.text = text;
      n.updatedAt = Date.now();
    }
    editingNoteId = null;
    saveNotes();
  });

  form.append(area, actions);
  return form;
}

// ---------- Progres ----------
function renderProgress() {
  const done = tasks.filter((t) => t.done);
  const total = tasks.length;
  const pct = total ? Math.round((done.length / total) * 100) : 0;
  const today = dayKey(Date.now());

  $('#stat-done').textContent = done.length;
  $('#stat-open').textContent = total - done.length;
  $('#stat-today').textContent = done.filter((t) => dayKey(t.doneAt) === today).length;
  $('#bar-fill').style.width = pct + '%';
  $('#bar-label').textContent = `${pct}% finalizat`;

  // Task-uri finalizate în fiecare din ultimele 7 zile
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({ key: dayKey(d), label: d.toLocaleDateString('ro-RO', { weekday: 'short' }) });
  }
  const counts = days.map((d) => done.filter((t) => dayKey(t.doneAt) === d.key).length);
  const max = Math.max(1, ...counts);

  const week = $('#week');
  week.replaceChildren();
  days.forEach((d, i) => {
    const col = document.createElement('div');
    col.className = 'day';
    const count = document.createElement('small');
    count.textContent = counts[i];
    const bar = document.createElement('div');
    bar.className = 'day-bar';
    bar.style.height = (counts[i] / max) * 100 + 'px';
    const label = document.createElement('small');
    label.textContent = d.label;
    col.append(count, bar, label);
    week.append(col);
  });
}

renderTasks();
renderNotes();
renderProgress();
