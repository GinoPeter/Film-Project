import {
  STORAGE_KEY,
  buildShareUrl,
  buildTimeline,
  createEmptySheet,
  createSampleSheet,
  decodeSheetFromToken,
  formatDate,
  formatTime,
  generateId,
  getSortedCast,
  getSortedScenes,
  normalizeSheet,
  readTokenFromHash,
} from './sheet.js';

const els = {
  modeEditBtn: document.getElementById('mode-edit-btn'),
  modeSheetBtn: document.getElementById('mode-sheet-btn'),
  shareBtn: document.getElementById('share-btn'),
  printBtn: document.getElementById('print-btn'),
  sharedBanner: document.getElementById('shared-banner'),
  copySharedBtn: document.getElementById('copy-shared-btn'),
  toast: document.getElementById('toast'),

  editView: document.getElementById('edit-view'),
  sheetView: document.getElementById('sheet-view'),

  inputTitle: document.getElementById('input-title'),
  inputDate: document.getElementById('input-date'),
  inputGeneralCall: document.getElementById('input-general-call'),
  inputLocation: document.getElementById('input-location'),
  saveIndicator: document.getElementById('save-indicator'),

  scenesCount: document.getElementById('scenes-count'),
  castCount: document.getElementById('cast-count'),
  scenesEditorList: document.getElementById('scenes-editor-list'),
  castEditorList: document.getElementById('cast-editor-list'),
  addSceneBtn: document.getElementById('add-scene-btn'),
  addCastBtn: document.getElementById('add-cast-btn'),
  loadSampleBtn: document.getElementById('load-sample-btn'),
  clearSheetBtn: document.getElementById('clear-sheet-btn'),
  previewSheetBtn: document.getElementById('preview-sheet-btn'),

  sheetTitle: document.getElementById('sheet-title'),
  sheetDate: document.getElementById('sheet-date'),
  sheetLocation: document.getElementById('sheet-location'),
  sheetGeneralCall: document.getElementById('sheet-general-call'),
  sheetBody: document.getElementById('sheet-body'),
  sheetSummaryCounts: document.getElementById('sheet-summary-counts'),
  filterPills: Array.from(document.querySelectorAll('.filter-pill')),
};

let localSheet = loadLocalSheet();
let sharedSheet = null;
let currentMode = 'edit';
let currentFilter = 'timeline';
let toastTimer = null;

function loadLocalSheet() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const sample = createSampleSheet();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sample));
      return sample;
    }
    return normalizeSheet(JSON.parse(raw));
  } catch {
    return createSampleSheet();
  }
}

function saveLocalSheet() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(localSheet));
    els.saveIndicator.textContent = 'Saved locally';
  } catch {
    els.saveIndicator.textContent = 'Unable to save locally';
  }
}

function getDisplayedSheet() {
  return currentMode === 'sheet' && sharedSheet ? sharedSheet : localSheet;
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2600);
}

function setMode(mode) {
  currentMode = mode;
  const isEdit = mode === 'edit';

  els.editView.hidden = !isEdit;
  els.sheetView.hidden = isEdit;
  els.modeEditBtn.classList.toggle('is-active', isEdit);
  els.modeSheetBtn.classList.toggle('is-active', !isEdit);
  els.sharedBanner.hidden = isEdit || !sharedSheet;

  if (!isEdit) {
    renderSheet();
  }
}

function setFilter(filter) {
  currentFilter = filter;
  for (const pill of els.filterPills) {
    const active = pill.dataset.filter === filter;
    pill.classList.toggle('is-active', active);
    pill.setAttribute('aria-selected', String(active));
  }
  renderSheet();
}

function createField(labelText, inputEl, extraClass = '') {
  const label = document.createElement('label');
  label.className = `field ${extraClass}`.trim();

  const span = document.createElement('span');
  span.className = 'field-label';
  span.textContent = labelText;

  label.append(span, inputEl);
  return label;
}

function renderEditor() {
  els.inputTitle.value = localSheet.title;
  els.inputDate.value = localSheet.date;
  els.inputGeneralCall.value = localSheet.generalCall;
  els.inputLocation.value = localSheet.location;

  renderScenesEditor();
  renderCastEditor();
}

function renderScenesEditor(focusId = null) {
  els.scenesCount.textContent = String(localSheet.scenes.length);
  els.scenesEditorList.replaceChildren();

  if (localSheet.scenes.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-editor-state';
    empty.textContent = 'No scenes yet. Add your first scene to build the day schedule.';
    els.scenesEditorList.append(empty);
    return;
  }

  for (const scene of localSheet.scenes) {
    const row = document.createElement('div');
    row.className = 'editor-row editor-row-scene';

    const numInput = document.createElement('input');
    numInput.type = 'text';
    numInput.placeholder = '4A';
    numInput.value = scene.number;
    numInput.addEventListener('input', () => {
      scene.number = numInput.value;
      saveLocalSheet();
    });

    const timeInput = document.createElement('input');
    timeInput.type = 'time';
    timeInput.value = scene.time;
    timeInput.addEventListener('input', () => {
      scene.time = timeInput.value;
      saveLocalSheet();
    });

    const descInput = document.createElement('input');
    descInput.type = 'text';
    descInput.placeholder = 'EXT. FORT KOCHI JETTY - Arjun arrives';
    descInput.value = scene.description;
    descInput.addEventListener('input', () => {
      scene.description = descInput.value;
      saveLocalSheet();
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'remove-btn';
    removeBtn.setAttribute('aria-label', `Remove scene ${scene.number || ''}`.trim());
    removeBtn.title = 'Remove scene';
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => {
      localSheet.scenes = localSheet.scenes.filter((s) => s.id !== scene.id);
      saveLocalSheet();
      renderScenesEditor();
    });

    row.append(
      createField('Scene #', numInput),
      createField('Time', timeInput),
      createField('Description', descInput, 'field-desc'),
      removeBtn,
    );
    els.scenesEditorList.append(row);

    if (focusId === scene.id) {
      numInput.focus();
    }
  }
}

function renderCastEditor(focusId = null) {
  els.castCount.textContent = String(localSheet.cast.length);
  els.castEditorList.replaceChildren();

  if (localSheet.cast.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-editor-state';
    empty.textContent = 'No cast added yet. Add actors and their individual call times.';
    els.castEditorList.append(empty);
    return;
  }

  for (const member of localSheet.cast) {
    const row = document.createElement('div');
    row.className = 'editor-row editor-row-cast';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.placeholder = 'Nivin Pauly';
    nameInput.value = member.name;
    nameInput.addEventListener('input', () => {
      member.name = nameInput.value;
      saveLocalSheet();
    });

    const charInput = document.createElement('input');
    charInput.type = 'text';
    charInput.placeholder = 'Arjun Menon';
    charInput.value = member.character;
    charInput.addEventListener('input', () => {
      member.character = charInput.value;
      saveLocalSheet();
    });

    const timeInput = document.createElement('input');
    timeInput.type = 'time';
    timeInput.value = member.callTime;
    timeInput.addEventListener('input', () => {
      member.callTime = timeInput.value;
      saveLocalSheet();
    });

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'remove-btn';
    removeBtn.setAttribute('aria-label', `Remove ${member.name || 'cast member'}`);
    removeBtn.title = 'Remove cast member';
    removeBtn.textContent = '×';
    removeBtn.addEventListener('click', () => {
      localSheet.cast = localSheet.cast.filter((c) => c.id !== member.id);
      saveLocalSheet();
      renderCastEditor();
    });

    row.append(
      createField('Actor Name', nameInput, 'field-name'),
      createField('Character', charInput),
      createField('Call Time', timeInput),
      removeBtn,
    );
    els.castEditorList.append(row);

    if (focusId === member.id) {
      nameInput.focus();
    }
  }
}

function buildRowElement({ time, badge, badgeClass, title, subtitle }) {
  const li = document.createElement('li');
  li.className = 'timeline-row';

  const formattedTime = formatTime(time);
  const timeEl = document.createElement('div');
  timeEl.className = `timeline-time ${formattedTime === 'TBD' ? 'is-tbd' : ''}`.trim();
  timeEl.textContent = formattedTime;

  const contentEl = document.createElement('div');
  contentEl.className = 'timeline-content';

  const topEl = document.createElement('div');
  topEl.className = 'timeline-top';

  const badgeEl = document.createElement('span');
  badgeEl.className = `kind-badge ${badgeClass}`;
  badgeEl.textContent = badge;
  topEl.append(badgeEl);

  const titleEl = document.createElement('div');
  titleEl.className = 'timeline-title';
  titleEl.textContent = title;

  contentEl.append(topEl, titleEl);

  if (subtitle) {
    const subEl = document.createElement('div');
    subEl.className = 'timeline-subtitle';
    subEl.textContent = subtitle;
    contentEl.append(subEl);
  }

  li.append(timeEl, contentEl);
  return li;
}

function renderSheet() {
  const sheet = getDisplayedSheet();

  els.sheetTitle.textContent = sheet.title || 'Shoot Day Call Sheet';
  els.sheetDate.textContent = formatDate(sheet.date);
  els.sheetLocation.textContent = sheet.location || 'Location TBD';
  els.sheetGeneralCall.textContent = formatTime(sheet.generalCall);

  const sceneLabel = `${sheet.scenes.length} ${sheet.scenes.length === 1 ? 'scene' : 'scenes'}`;
  const castLabel = `${sheet.cast.length} cast`;
  els.sheetSummaryCounts.textContent = `${sceneLabel} · ${castLabel}`;

  els.sheetBody.replaceChildren();

  let rows = [];
  if (currentFilter === 'timeline') {
    rows = buildTimeline(sheet).map((item) => ({
      time: item.time,
      badge: item.badge,
      badgeClass:
        item.kind === 'general'
          ? 'kind-general'
          : item.kind === 'cast'
            ? 'kind-cast'
            : 'kind-scene',
      title: item.title,
      subtitle: item.subtitle,
    }));
  } else if (currentFilter === 'scenes') {
    rows = getSortedScenes(sheet.scenes).map((sc) => ({
      time: sc.time,
      badge: sc.number ? `Scene ${sc.number}` : 'Scene',
      badgeClass: 'kind-scene',
      title: sc.description || 'Scene description TBD',
      subtitle: '',
    }));
  } else if (currentFilter === 'cast') {
    rows = getSortedCast(sheet.cast).map((ca) => ({
      time: ca.callTime,
      badge: 'Cast Call',
      badgeClass: 'kind-cast',
      title: ca.name || 'Unnamed Cast',
      subtitle: ca.character ? `as ${ca.character}` : 'Role TBD',
    }));
  }

  if (rows.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'sheet-empty';
    const msg = document.createElement('p');
    msg.textContent = 'Nothing scheduled here yet.';
    empty.append(msg);

    if (!sharedSheet) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-sm';
      btn.textContent = 'Back to Edit';
      btn.addEventListener('click', () => setMode('edit'));
      empty.append(btn);
    }

    els.sheetBody.append(empty);
    return;
  }

  const list = document.createElement('ol');
  list.className = 'timeline-list';
  for (const row of rows) {
    list.append(buildRowElement(row));
  }
  els.sheetBody.append(list);
}

async function copyShareLink() {
  const url = buildShareUrl(getDisplayedSheet(), window.location.href);
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(url);
      showToast('Share link copied to clipboard');
      return;
    }
  } catch {
    // Fallback below if clipboard permission is blocked
  }

  const temp = document.createElement('textarea');
  temp.value = url;
  temp.setAttribute('readonly', '');
  temp.style.position = 'fixed';
  temp.style.opacity = '0';
  document.body.append(temp);
  temp.select();
  const ok = document.execCommand('copy');
  temp.remove();

  if (ok) {
    showToast('Share link copied to clipboard');
  } else {
    window.prompt('Copy this share link:', url);
  }
}

function handleHashChange() {
  const token = readTokenFromHash(window.location.hash);
  if (!token) {
    sharedSheet = null;
    els.sharedBanner.hidden = true;
    return;
  }

  const decoded = decodeSheetFromToken(token);
  if (decoded) {
    sharedSheet = decoded;
    setMode('sheet');
  } else {
    sharedSheet = null;
    showToast('Shared link was invalid — showing your local sheet');
    setMode('edit');
  }
}

function bindEvents() {
  els.modeEditBtn.addEventListener('click', () => setMode('edit'));
  els.modeSheetBtn.addEventListener('click', () => setMode('sheet'));
  els.previewSheetBtn.addEventListener('click', () => {
    setMode('sheet');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.shareBtn.addEventListener('click', copyShareLink);
  els.printBtn.addEventListener('click', () => {
    renderSheet();
    window.print();
  });

  els.copySharedBtn.addEventListener('click', () => {
    if (!sharedSheet) return;
    localSheet = normalizeSheet(sharedSheet);
    saveLocalSheet();
    sharedSheet = null;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    renderEditor();
    setMode('edit');
    showToast('Copied shared sheet to your local editor');
  });

  for (const pill of els.filterPills) {
    pill.addEventListener('click', () => setFilter(pill.dataset.filter));
  }

  els.inputTitle.addEventListener('input', () => {
    localSheet.title = els.inputTitle.value;
    saveLocalSheet();
  });
  els.inputDate.addEventListener('input', () => {
    localSheet.date = els.inputDate.value;
    saveLocalSheet();
  });
  els.inputGeneralCall.addEventListener('input', () => {
    localSheet.generalCall = els.inputGeneralCall.value;
    saveLocalSheet();
  });
  els.inputLocation.addEventListener('input', () => {
    localSheet.location = els.inputLocation.value;
    saveLocalSheet();
  });

  els.addSceneBtn.addEventListener('click', () => {
    const newScene = { id: generateId('sc'), number: '', description: '', time: '' };
    localSheet.scenes.push(newScene);
    saveLocalSheet();
    renderScenesEditor(newScene.id);
  });

  els.addCastBtn.addEventListener('click', () => {
    const newMember = { id: generateId('ca'), name: '', character: '', callTime: '' };
    localSheet.cast.push(newMember);
    saveLocalSheet();
    renderCastEditor(newMember.id);
  });

  els.loadSampleBtn.addEventListener('click', () => {
    localSheet = createSampleSheet();
    saveLocalSheet();
    renderEditor();
    showToast('Sample shoot loaded');
  });

  els.clearSheetBtn.addEventListener('click', () => {
    localSheet = createEmptySheet();
    saveLocalSheet();
    renderEditor();
    showToast('Call sheet cleared');
  });

  window.addEventListener('hashchange', handleHashChange);
}

renderEditor();
bindEvents();
handleHashChange();
if (!sharedSheet) {
  setMode('edit');
}
