let students = [];
let editId = null;
let pendingDeleteId = null;

const form = $('form');
const submitBtn = $('submit-btn');
const cancelEditBtn = $('cancel-edit-btn');
const formHeading = $('form-heading');
const formSubtitle = $('form-subtitle');
const editBadge = $('edit-badge');
const searchInput = $('search-input');
const courseFilter = $('course-filter');
const statusBanner = $('status-banner');
const deleteDialog = $('delete-dialog');
const deleteDialogDesc = $('delete-dialog-desc');

let statusTimer;

// Sync ARIA validation state with native :user-invalid
const linkError = (el, shown) => {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  else el.removeAttribute('aria-describedby');
};

const announcer = document.createElement('div');
announcer.setAttribute('aria-live', 'polite');
announcer.classList.add('visually-hidden');
document.body.append(announcer);
let announceTimer;
let announcedField;

const spokenText = (node) => {
  const copy = node.cloneNode(true);
  copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
  copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => n.replaceWith(`${n.getAttribute('aria-label')}: `));
  return copy.textContent.replace(/\s+/g, ' ').trim();
};

const announceError = (el) => {
  const error = document.getElementById(el.dataset.error);
  if (!error) return;
  const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
  clearTimeout(announceTimer);
  announcer.textContent = '';
  announcedField = el;
  announceTimer = setTimeout(() => {
    announcer.textContent = label + spokenText(error);
  }, 500);
};

const flagged = new WeakSet();
const announced = new WeakSet();
const syncAria = (el, announce = false) => {
  if (!el.matches?.('input, select, textarea')) return;
  const invalid = el.matches(':user-invalid');
  if (invalid) {
    if (announce && !announced.has(el)) {
      announceError(el);
      announced.add(el);
    }
    el.setAttribute('aria-invalid', 'true');
    linkError(el, true);
    flagged.add(el);
  } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
    el.setAttribute('aria-invalid', 'false');
    linkError(el, false);
    flagged.delete(el);
    announced.delete(el);
    if (announcedField === el) {
      clearTimeout(announceTimer);
      announcer.textContent = '';
    }
  }
};

form.querySelectorAll('input').forEach((el) => syncAria(el));
form.addEventListener('blur', (e) => syncAria(e.target, true), true);
form.addEventListener('input', (e) => {
  if (e.target.hasAttribute('aria-invalid')) syncAria(e.target);
});
form.addEventListener('invalid', (e) => {
  announced.add(e.target);
  syncAria(e.target);
}, true);
form.addEventListener('reset', () => {
  setTimeout(() => [...form.elements].forEach((el) => syncAria(el)));
});

function showStatus(message, isError = false) {
  clearTimeout(statusTimer);
  statusBanner.textContent = message;
  statusBanner.classList.toggle('is-error', isError);
  statusBanner.hidden = false;
  statusTimer = setTimeout(() => {
    statusBanner.hidden = true;
  }, 4000);
}

function initials(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}

function populateCourseFilter() {
  const previous = courseFilter.value;
  const courses = [...new Set(students.map((s) => s.course.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  courseFilter.innerHTML = '<option value="">All courses</option>' +
    courses.map((c) => `<option value="${safe(c)}">${safe(c)}</option>`).join('');
  if (courses.includes(previous)) courseFilter.value = previous;
  $('stat-total').textContent = students.length;
  $('stat-courses').textContent = courses.length;
}

function renderList() {
  const query = searchInput.value.trim().toLowerCase();
  const course = courseFilter.value;
  const filtered = students.filter((s) => {
    const matchesCourse = !course || s.course.trim() === course;
    if (!matchesCourse) return false;
    if (!query) return true;
    return [s.name, s.roll, s.course, s.email].some((v) => String(v || '').toLowerCase().includes(query));
  });

  $('directory-meta').textContent = students.length
    ? `Showing ${filtered.length} of ${students.length} ${students.length === 1 ? 'student' : 'students'}`
    : 'No students enrolled yet';

  if (!filtered.length) {
    $('table-region').hidden = true;
    $('empty-state').hidden = false;
    $('empty-title').textContent = students.length ? 'No matching students' : 'No students enrolled yet';
    $('empty-desc').textContent = students.length
      ? 'Try clearing the search query or selecting all courses.'
      : 'Use the form to add your first student record.';
    $('list').innerHTML = '';
    return;
  }

  $('empty-state').hidden = true;
  $('table-region').hidden = false;
  $('list').innerHTML = filtered.map((s) => {
    const editingClass = s._id === editId ? ' class="is-editing"' : '';
    return `<tr${editingClass}>
      <th scope="row">
        <div class="student-cell">
          <span class="avatar" aria-hidden="true">${safe(initials(s.name))}</span>
          <span>${safe(s.name)}</span>
        </div>
      </th>
      <td><span class="roll-code">${safe(s.roll)}</span></td>
      <td><span class="course-pill">${safe(s.course)}</span></td>
      <td><a class="email-link" href="mailto:${safe(s.email)}">${safe(s.email)}</a></td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="edit" data-id="${safe(s._id)}">Edit</button>
          <button type="button" class="btn btn-ghost-danger btn-sm" data-action="delete" data-id="${safe(s._id)}">Delete</button>
        </div>
      </td>
    </tr>`;
  }).join('');
}

async function load() {
  students = await api('/api/students');
  populateCourseFilter();
  renderList();
}

function setEditMode(student) {
  if (!student) {
    editId = null;
    form.reset();
    formHeading.textContent = 'Add Student';
    formSubtitle.textContent = 'Enter student details to enroll them in the directory.';
    submitBtn.textContent = 'Save student';
    cancelEditBtn.hidden = true;
    editBadge.hidden = true;
    renderList();
    return;
  }

  editId = student._id;
  for (const key of ['name', 'roll', 'course', 'email']) {
    form.elements[key].value = student[key];
    syncAria(form.elements[key]);
  }
  formHeading.textContent = 'Edit Student';
  formSubtitle.textContent = `Updating record for ${student.name}.`;
  submitBtn.textContent = 'Update student';
  cancelEditBtn.hidden = false;
  editBadge.hidden = false;
  renderList();
  form.elements.name.focus();
}

$('list').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const student = students.find((s) => s._id === btn.dataset.id);
  if (!student) return;

  if (btn.dataset.action === 'edit') {
    setEditMode(student);
  } else if (btn.dataset.action === 'delete') {
    pendingDeleteId = student._id;
    deleteDialogDesc.textContent = `Remove ${student.name} (${student.roll}) from the student directory?`;
    deleteDialog.showModal();
  }
});

deleteDialog.addEventListener('close', async () => {
  const choice = deleteDialog.returnValue;
  deleteDialog.returnValue = '';
  const targetId = pendingDeleteId;
  pendingDeleteId = null;
  if (choice !== 'delete' || !targetId) return;

  await api('/api/students/' + targetId, 'DELETE');
  if (editId === targetId) setEditMode(null);
  await load();
  showStatus('Student record deleted.');
});

cancelEditBtn.addEventListener('click', () => {
  setEditMode(null);
});

searchInput.addEventListener('input', renderList);
courseFilter.addEventListener('change', renderList);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const isEditing = Boolean(editId);
  const data = Object.fromEntries(new FormData(form));
  submitBtn.disabled = true;
  try {
    await api('/api/students' + (editId ? '/' + editId : ''), editId ? 'PUT' : 'POST', data);
    setEditMode(null);
    await load();
    showStatus(isEditing ? 'Student record updated.' : 'Student added to directory.');
  } finally {
    submitBtn.disabled = false;
  }
});

load();
