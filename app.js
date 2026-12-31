'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG = 'stage-draw.language';
const STORAGE_STATE = 'stage-draw.state.v1';
const STORAGE_PREFS = 'stage-draw.prefs.v1';
const SCHEMA_VERSION = 1;
const SHARE_URL = 'https://peterkuo.github.io/stage-draw/';
const VALID_MODES = ['auto', 'manual', 'instant'];
const VALID_THEMES = ['light', 'dark'];
const VALID_SOUNDS = ['off', 'on'];
const MIN_BATCH = 1;
const MAX_BATCH = 50;

const SAMPLE_NAMES = [
  '陳怡君', '林志明', '黃雅婷', '張家豪',
  '李佳穎', '王俊傑', '吳佩珊', '劉冠宇',
  '蔡欣怡', '楊宗翰', '許雅雯', '鄭宇軒'
];

const language = el('language');
const helpDialog = el('helpDialog');
const roundDialog = el('roundDialog');
const listDialog = el('listDialog');
const historyDialog = el('historyDialog');

// --- Language & Release ---
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORAGE_LANG)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function getTexts() {
  return messages[currentLang()] || messages.en;
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    if (el(id)) el(id).setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    if (t[node.dataset.text]) node.textContent = t[node.dataset.text];
  }
  for (const node of document.querySelectorAll('[data-label]')) {
    const label = t[node.dataset.label];
    if (label) {
      node.setAttribute('aria-label', label);
      node.setAttribute('title', label);
    }
  }
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(STORAGE_LANG, choice);
    else localStorage.removeItem(STORAGE_LANG);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => helpDialog.showModal();
translate();

// --- App State & Defensive Schema Migration ---
const defaultPrefs = {
  schemaVersion: SCHEMA_VERSION,
  mode: 'auto',      // 'auto' | 'manual' | 'instant'
  theme: 'light',    // 'light' | 'dark'
  sound: 'off',      // 'off' | 'on'
  sideOpen: true
};

const defaultState = {
  schemaVersion: SCHEMA_VERSION,
  rawText: '',
  totalCount: 0,
  pool: [],          // remaining names in acrylic box
  history: [],       // [{ id, order, name, prize, status: 'won'|'void', isRedraw }]
  lastBatchIds: [],  // ids from the latest draw
  prize: '',
  batchSize: 1,
  nextOrder: 1
};

function sanitizePrefs(raw) {
  const base = structuredClone(defaultPrefs);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  base.schemaVersion = SCHEMA_VERSION;
  if (VALID_MODES.includes(raw.mode)) base.mode = raw.mode;
  if (VALID_THEMES.includes(raw.theme)) base.theme = raw.theme;
  if (VALID_SOUNDS.includes(raw.sound)) base.sound = raw.sound;
  if (typeof raw.sideOpen === 'boolean') base.sideOpen = raw.sideOpen;
  return base;
}

function sanitizeHistoryEntry(item, fallbackOrder) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
  if (typeof item.name !== 'string' || !item.name.trim()) return null;
  const order = Number.isInteger(item.order) && item.order > 0 ? item.order : fallbackOrder;
  return {
    id: typeof item.id === 'string' && item.id ? item.id : `restored-${order}-${Math.random().toString(36).slice(2, 6)}`,
    order,
    name: item.name,
    prize: typeof item.prize === 'string' ? item.prize.slice(0, 60) : '',
    status: item.status === 'void' ? 'void' : 'won',
    isRedraw: Boolean(item.isRedraw)
  };
}

function clampBatch(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return 1;
  return Math.min(MAX_BATCH, Math.max(MIN_BATCH, n));
}

function sanitizeState(raw) {
  const base = structuredClone(defaultState);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  base.schemaVersion = SCHEMA_VERSION;
  base.rawText = typeof raw.rawText === 'string' ? raw.rawText : '';
  base.pool = Array.isArray(raw.pool)
    ? raw.pool.filter(item => typeof item === 'string' && item.trim())
    : [];
  const history = [];
  if (Array.isArray(raw.history)) {
    for (let i = 0; i < raw.history.length; i++) {
      const clean = sanitizeHistoryEntry(raw.history[i], i + 1);
      if (clean) history.push(clean);
    }
  }
  base.history = history;
  const idSet = new Set(history.map(h => h.id));
  base.lastBatchIds = Array.isArray(raw.lastBatchIds)
    ? raw.lastBatchIds.filter(id => typeof id === 'string' && idSet.has(id))
    : [];
  base.prize = typeof raw.prize === 'string' ? raw.prize.trim().slice(0, 60) : '';
  base.batchSize = clampBatch(raw.batchSize);
  const maxOrder = history.reduce((acc, h) => Math.max(acc, h.order), 0);
  const savedOrder = Number.isInteger(raw.nextOrder) && raw.nextOrder > 0 ? raw.nextOrder : 1;
  base.nextOrder = Math.max(savedOrder, maxOrder + 1);
  const minTotal = base.pool.length + history.length;
  base.totalCount = Number.isInteger(raw.totalCount) && raw.totalCount >= 0
    ? Math.max(raw.totalCount, minTotal)
    : minTotal;
  return base;
}

function loadJSON(key, sanitize) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return sanitize(null);
    return sanitize(JSON.parse(raw));
  } catch {
    return sanitize(null);
  }
}

let prefs = loadJSON(STORAGE_PREFS, sanitizePrefs);
function boxSnapshot() {
  try { return localStorage.getItem(STORAGE_STATE); }
  catch { return null; }
}
function readBox(snapshot) {
  try { return sanitizeState(JSON.parse(snapshot)); }
  catch { return sanitizeState(null); }
}
let savedBox = boxSnapshot();
let state = readBox(savedBox);
let localOnly = false;
let boxGeneration = 0;
let pendingAbsence = null;
let isRolling = false;
let activeRollMode = 'auto';
let rollTimer = null;
let manualPendingPick = null;
let confirmResetUntil = 0;
let confirmClearUntil = 0;
let confirmUndoUntil = 0;
let confirmErrorResetUntil = 0;
let resetConfirmTimer = null;
let clearConfirmTimer = null;
let undoConfirmTimer = null;
let errorResetTimer = null;
let noticeTimer = null;
let toastTimer = null;
let toastHideTimer = null;
let audioCtx = null;

// Guard for site.js update reload check
function isDrawBusy() {
  return isRolling || state.history.length > 0;
}

function saveState() {
  state.schemaVersion = SCHEMA_VERSION;
  state.revision = crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  try {
    if (localOnly) throw new Error('Local session');
    const snapshot = JSON.stringify(state);
    localStorage.setItem(STORAGE_STATE, snapshot);
    savedBox = snapshot;
  } catch {
    localOnly = true;
    showNotice('本頁暫時無法儲存，請保留本頁並複製紀錄');
  }
}

// The host must see the current draw before acting. Never replay stale intent.
function currentBox() {
  if (localOnly) return true;
  const snapshot = boxSnapshot();
  if (snapshot === savedBox) return true;
  boxGeneration++;
  cancelActiveRoll();
  resetConfirmButtons();
  confirmErrorResetUntil = 0;
  savedBox = snapshot;
  state = readBox(snapshot);
  if (roundDialog.open) roundDialog.close();
  if (historyDialog.open) el('copyFallback').hidden = true;
  renderStage();
  showToast('另一頁已變更籤箱，本次未執行。請確認最新紀錄後再操作。', 4200);
  return false;
}

function guardBox(action) {
  return (...args) => {
    const generation = boxGeneration;
    const commit = () => {
      if (generation === boxGeneration && currentBox()) return action(...args);
    };
    if (!localOnly && navigator.locks) return navigator.locks.request(STORAGE_STATE, commit);
    return commit();
  };
}

window.addEventListener('storage', event => {
  if (!localOnly && (event.key === STORAGE_STATE || event.key === null) && boxSnapshot() !== savedBox) {
    showNotice('另一頁已更新，請核對籤箱。可重整查看最新紀錄。', 5000);
  }
});

function savePrefs() {
  prefs.schemaVersion = SCHEMA_VERSION;
  try {
    localStorage.setItem(STORAGE_PREFS, JSON.stringify(prefs));
  } catch {}
}

// --- Global Error Escape Hatch ---
function showErrorBanner() {
  const banner = el('errorBanner');
  if (banner) banner.hidden = false;
}

function handleUnexpectedError(event) {
  if (event && event.target && event.target !== window && event.type === 'error') return;
  const msg = String(event?.message || event?.reason?.message || event?.reason || '');
  if (/ResizeObserver loop/i.test(msg)) return;
  showErrorBanner();
}

window.addEventListener('error', handleUnexpectedError);
window.addEventListener('unhandledrejection', handleUnexpectedError);

el('errorReloadBtn').onclick = () => {
  history.go(0);
};

el('errorResetBtn').onclick = guardBox(() => {
  const btn = el('errorResetBtn');
  const now = Date.now();
  if (now > confirmErrorResetUntil) {
    confirmErrorResetUntil = now + 4000;
    btn.classList.add('confirming');
    btn.textContent = '再按一次清除並重載';
    if (errorResetTimer) clearTimeout(errorResetTimer);
    errorResetTimer = setTimeout(() => {
      if (Date.now() >= confirmErrorResetUntil) {
        btn.classList.remove('confirming');
        btn.textContent = '重設設定';
      }
    }, 4100);
    return;
  }
  cancelActiveRoll();
  try { localStorage.removeItem(STORAGE_PREFS); } catch {}
  try { localStorage.removeItem(STORAGE_STATE); } catch {}
  try { localStorage.removeItem(STORAGE_LANG); } catch {}
  history.go(0);
});

el('errorDismissBtn').onclick = () => {
  el('errorBanner').hidden = true;
};

// --- Sound (Optional Web Audio, zero silent keep-alive) ---
function playTone(type) {
  if (prefs.sound !== 'on' && type !== 'test') return;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  try {
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    if (type === 'tick') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
      return;
    }

    // Reveal chime (warm two-note bell)
    const notes = [587.33, 880];
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      const start = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  } catch {}
}

// --- List Parsing & Crypto Random ---
function parseLines(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);
}

function countDuplicates(list) {
  const seen = new Set();
  let dups = 0;
  for (const item of list) {
    if (seen.has(item)) dups++;
    else seen.add(item);
  }
  return dups;
}

function randomIndex(max) {
  if (max <= 1) return 0;
  if (window.crypto && window.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / max) * max;
    let val;
    do {
      window.crypto.getRandomValues(arr);
      val = arr[0];
    } while (val >= limit);
    return val % max;
  }
  return Math.floor(Math.random() * max);
}

// --- UI Helpers ---
function showToast(msg, duration = 1800) {
  const toast = el('toast');
  if (!toast || !msg) return;
  toast.textContent = msg;
  if (toastHideTimer) { clearTimeout(toastHideTimer); toastHideTimer = null; }
  try {
    if (typeof toast.showPopover === 'function' && !toast.matches(':popover-open')) {
      toast.showPopover();
    }
  } catch {}
  toast.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    toastHideTimer = setTimeout(() => {
      try {
        if (typeof toast.hidePopover === 'function' && toast.matches(':popover-open')) {
          toast.hidePopover();
        }
      } catch {}
    }, 200);
  }, duration);
}

function showNotice(msg, duration = 2600) {
  const node = el('stageNotice');
  node.textContent = msg;
  if (noticeTimer) clearTimeout(noticeTimer);
  if (msg && duration > 0) {
    noticeTimer = setTimeout(() => { node.textContent = ''; }, duration);
  }
}

function applyTheme() {
  const theme = prefs.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#161816' : '#f5f3ec');
}

function applySideToggle() {
  const ws = el('workspace');
  const btn = el('toggleSideBtn');
  ws.classList.toggle('side-hidden', !prefs.sideOpen);
  btn.setAttribute('aria-pressed', String(prefs.sideOpen));
  btn.textContent = prefs.sideOpen ? '隱藏紀錄' : '顯示紀錄';
}

function resetConfirmButtons() {
  confirmResetUntil = 0;
  confirmClearUntil = 0;
  confirmUndoUntil = 0;
  if (resetConfirmTimer) { clearTimeout(resetConfirmTimer); resetConfirmTimer = null; }
  if (clearConfirmTimer) { clearTimeout(clearConfirmTimer); clearConfirmTimer = null; }
  if (undoConfirmTimer) { clearTimeout(undoConfirmTimer); undoConfirmTimer = null; }
  const resetBtn = el('resetPoolBtn');
  if (resetBtn) {
    resetBtn.classList.remove('confirming');
    resetBtn.textContent = '全部重放進籤箱';
  }
  const undoBtn = el('undoDrawBtn');
  if (undoBtn) {
    undoBtn.classList.remove('confirming');
    undoBtn.textContent = '撤銷這輪';
  }
  for (const id of ['clearSideBtn', 'clearModalBtn']) {
    const b = el(id);
    if (b) {
      b.classList.remove('confirming');
      b.textContent = '清空紀錄';
    }
  }
}

function cancelActiveRoll() {
  pendingAbsence = null;
  if (rollTimer) {
    clearTimeout(rollTimer);
    rollTimer = null;
  }
  isRolling = false;
  manualPendingPick = null;
}

function updateListDialogStats() {
  const names = parseLines(el('namesInput').value);
  el('inputLineCount').textContent = `共 ${names.length} 位`;
  const dups = countDuplicates(names);
  const dupBar = el('dupBar');
  if (dups > 0) {
    el('dupText').textContent = `偵測到 ${dups} 筆重複姓名`;
    dupBar.hidden = false;
  } else {
    dupBar.hidden = true;
  }
}

function renderBatchButtons() {
  for (const btn of el('batchSelector').querySelectorAll('.seg-btn')) {
    const val = Number(btn.dataset.batch);
    btn.setAttribute('aria-pressed', String(val === state.batchSize));
  }
  const customInput = el('customBatchInput');
  if (customInput && document.activeElement !== customInput) {
    customInput.value = String(state.batchSize);
  }
}

function renderHistoryList(listEl, emptyEl) {
  listEl.innerHTML = '';
  const items = state.history;
  emptyEl.hidden = items.length > 0;
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i];
    const li = document.createElement('li');
    li.className = 'history-item' + (item.status === 'void' ? ' is-void' : '');

    const main = document.createElement('div');
    main.className = 'history-item-main';

    const orderSpan = document.createElement('span');
    orderSpan.className = 'history-order';
    orderSpan.textContent = `#${String(item.order).padStart(2, '0')}`;

    const nameSpan = document.createElement('span');
    nameSpan.className = 'history-name';
    nameSpan.textContent = item.name;

    main.append(orderSpan, nameSpan);

    if (item.prize) {
      const prizeSpan = document.createElement('span');
      prizeSpan.className = 'history-prize';
      prizeSpan.textContent = `· ${item.prize}`;
      main.append(prizeSpan);
    }

    li.append(main);

    if (item.status === 'void') {
      const tag = document.createElement('span');
      tag.className = 'history-tag';
      tag.textContent = '已補抽';
      li.append(tag);
    } else if (item.isRedraw) {
      const tag = document.createElement('span');
      tag.className = 'history-tag';
      tag.textContent = '補抽';
      li.append(tag);
    }

    listEl.append(li);
  }
}

function renderStage() {
  const poolLen = state.pool.length;
  const total = Math.max(state.totalCount, poolLen + state.history.length);
  const activeWon = state.history.filter(x => x.status !== 'void').length;

  el('prizeHeadingText').textContent = state.prize ? `本輪：${state.prize}` : '自由抽獎';
  el('prizeBatchBadge').textContent = `${state.batchSize} 位`;
  el('boxStatusText').textContent = `籤箱剩 ${poolLen} / ${total}`;
  el('topPoolCount').textContent = String(poolLen);
  el('mobilePoolCount').textContent = String(poolLen);
  el('mobileHistoryCount').textContent = String(activeWon);
  el('sideHistoryCount').textContent = String(activeWon);
  el('modalHistoryCount').textContent = String(activeWon);

  const pct = total > 0 ? Math.round((poolLen / total) * 100) : 0;
  el('boxMeterFill').style.width = `${pct}%`;

  const card = el('drawCard');
  card.classList.toggle('is-rolling', isRolling);

  const hasNames = total > 0;
  const latestEntries = state.lastBatchIds
    .map(id => state.history.find(h => h.id === id))
    .filter(Boolean);

  el('cardEmpty').hidden = hasNames || isRolling;
  el('cardRolling').hidden = !isRolling;
  el('cardResult').hidden = isRolling || !hasNames || latestEntries.length === 0;
  el('cardReady').hidden = isRolling || !hasNames || latestEntries.length > 0;

  if (!el('cardReady').hidden) {
    el('readyCountText').textContent = poolLen > 0 ? `箱內共有 ${poolLen} 張籤` : '籤箱已全部抽完';
    el('readyHintText').textContent = poolLen > 0
      ? (state.batchSize > 1 ? `每次抽出 ${state.batchSize} 位，點擊下方按鈕或按空白鍵開始` : '點擊下方按鈕或按空白鍵開始')
      : '可開啟「名單」重放進籤箱，或檢視中獎紀錄';
  }

  const redrawSingleBtn = el('redrawSingleBtn');
  redrawSingleBtn.hidden = true;
  const undoDrawBtn = el('undoDrawBtn');
  undoDrawBtn.hidden = true;

  if (!el('cardResult').hidden) {
    const winnersWrap = el('resultWinners');
    winnersWrap.innerHTML = '';

    const canUndoBatch = latestEntries.length > 0 && latestEntries.every(e => e.status !== 'void' && !e.isRedraw);
    if (canUndoBatch) {
      undoDrawBtn.hidden = false;
    }

    if (latestEntries.length === 1) {
      const entry = latestEntries[0];
      const tag = entry.isRedraw ? '補抽揭曉' : '剛抽出';
      el('resultMeta').textContent = `${tag} · #${String(entry.order).padStart(2, '0')}${entry.prize ? ` · ${entry.prize}` : ''}`;

      const div = document.createElement('div');
      div.className = 'winner-single';
      div.textContent = entry.name;
      winnersWrap.append(div);

      if (entry.status !== 'void') {
        redrawSingleBtn.hidden = false;
        redrawSingleBtn.dataset.entryId = entry.id;
        redrawSingleBtn.disabled = poolLen === 0;
      }
    } else {
      const firstOrder = latestEntries[0].order;
      const lastOrder = latestEntries[latestEntries.length - 1].order;
      const prizeSuffix = latestEntries[0].prize ? ` · ${latestEntries[0].prize}` : '';
      el('resultMeta').textContent = `本輪抽出 ${latestEntries.length} 位 · #${String(firstOrder).padStart(2, '0')}–#${String(lastOrder).padStart(2, '0')}${prizeSuffix}`;

      const grid = document.createElement('div');
      grid.className = 'winner-grid';
      for (const entry of latestEntries) {
        const chip = document.createElement('div');
        chip.className = 'winner-chip' + (entry.status === 'void' ? ' is-void' : '');

        const ord = document.createElement('span');
        ord.className = 'winner-chip-order';
        ord.textContent = `#${String(entry.order).padStart(2, '0')}${entry.isRedraw ? ' 補抽' : ''}`;

        const nm = document.createElement('span');
        nm.className = 'winner-chip-name';
        nm.textContent = entry.name;

        chip.append(ord, nm);

        if (entry.status !== 'void' && poolLen > 0) {
          const rbtn = document.createElement('button');
          rbtn.type = 'button';
          rbtn.className = 'winner-chip-redraw';
          rbtn.textContent = '補抽';
          rbtn.setAttribute('aria-label', `${entry.name} 缺席補抽`);
          rbtn.onclick = guardBox(() => handleRedraw(entry.id));
          chip.append(rbtn);
        }
        grid.append(chip);
      }
      winnersWrap.append(grid);
    }
  }

  // Primary Button State
  const drawBtn = el('drawBtn');
  const drawLabel = el('drawBtnLabel');
  const drawSub = el('drawBtnSub');

  drawBtn.classList.remove('is-stop');
  if (isRolling) {
    if (activeRollMode === 'manual') {
      drawBtn.disabled = false;
      drawBtn.classList.add('is-stop');
      drawLabel.textContent = '停！揭曉結果';
      drawSub.textContent = '再按一次空白鍵';
    } else {
      drawBtn.disabled = true;
      drawLabel.textContent = '抽籤中…';
      drawSub.textContent = '請稍候';
    }
  } else if (!hasNames) {
    drawBtn.disabled = false;
    drawLabel.textContent = '先貼上參與名單';
    drawSub.textContent = '開啟名單面板';
  } else if (poolLen === 0) {
    drawBtn.disabled = false;
    drawLabel.textContent = '籤箱已空（查看紀錄）';
    drawSub.textContent = '可於名單面板重放籤箱';
  } else {
    drawBtn.disabled = false;
    const countToDraw = Math.min(state.batchSize, poolLen);
    drawLabel.textContent = countToDraw > 1 ? `一次抽出 ${countToDraw} 位` : '抽出下一位';
    drawSub.textContent = '空白鍵';
  }

  renderHistoryList(el('sideHistoryList'), el('sideHistoryEmpty'));
  renderHistoryList(el('modalHistoryList'), el('modalHistoryEmpty'));
}

// --- Draw Logic ---
function pickFromPool(count) {
  const picks = [];
  const n = Math.min(count, state.pool.length);
  for (let i = 0; i < n; i++) {
    const idx = randomIndex(state.pool.length);
    const [name] = state.pool.splice(idx, 1);
    picks.push(name);
  }
  return picks;
}

function finalizeDraw(picks, isRedraw = false, replaceBatch = true) {
  resetConfirmButtons();
  if (isRedraw && pendingAbsence) pendingAbsence.status = 'void';
  pendingAbsence = null;
  const newIds = [];
  for (const name of picks) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      order: state.nextOrder++,
      name,
      prize: state.prize,
      status: 'won',
      isRedraw
    };
    state.history.push(entry);
    newIds.push(entry.id);
  }

  if (replaceBatch) {
    state.lastBatchIds = newIds;
  } else {
    state.lastBatchIds = [...state.lastBatchIds, ...newIds];
  }

  rollTimer = null;
  isRolling = false;
  manualPendingPick = null;
  saveState();
  playTone('reveal');
  renderStage();
}

function runRollAnimation(count, isRedraw = false, replaceBatch = true) {
  if (state.pool.length === 0) {
    showNotice('籤箱已空，無法抽取');
    return;
  }

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mode = reduced ? 'instant' : prefs.mode;

  if (mode === 'instant') {
    const picks = pickFromPool(count);
    finalizeDraw(picks, isRedraw, replaceBatch);
    return;
  }

  activeRollMode = mode;
  isRolling = true;
  el('rollingTag').textContent = isRedraw ? '補抽中…' : (count > 1 ? `正在抽出 ${Math.min(count, state.pool.length)} 位…` : '抽籤中…');
  renderStage();

  const previewNames = state.pool.slice();

  if (mode === 'manual') {
    manualPendingPick = { count, isRedraw, replaceBatch };
    const tick = () => {
      if (!isRolling) return;
      el('rollingName').textContent = previewNames[randomIndex(previewNames.length)];
      playTone('tick');
      rollTimer = setTimeout(tick, 65);
    };
    tick();
    return;
  }

  // Auto decelerating roll (~1.8s)
  const delays = [50, 55, 60, 65, 70, 80, 95, 115, 140, 175, 220, 280, 360];
  let step = 0;

  const nextStep = () => {
    if (!isRolling) return;
    el('rollingName').textContent = previewNames[randomIndex(previewNames.length)];
    playTone('tick');
    if (step < delays.length) {
      rollTimer = setTimeout(nextStep, delays[step++]);
    } else {
      guardBox(() => {
        if (isRolling) finalizeDraw(pickFromPool(count), isRedraw, replaceBatch);
      })();
    }
  };
  nextStep();
}

function stopManualRoll() {
  if (!isRolling || !manualPendingPick) return;
  if (rollTimer) { clearTimeout(rollTimer); rollTimer = null; }
  const { count, isRedraw, replaceBatch } = manualPendingPick;
  const picks = pickFromPool(count);
  finalizeDraw(picks, isRedraw, replaceBatch);
}

const handleDrawButton = guardBox(() => {
  if (isRolling) {
    if (activeRollMode === 'manual') stopManualRoll();
    return;
  }
  const total = Math.max(state.totalCount, state.pool.length + state.history.length);
  if (total === 0) {
    openListModal();
    return;
  }
  if (state.pool.length === 0) {
    openHistoryModal();
    return;
  }
  showNotice('');
  runRollAnimation(state.batchSize, false, true);
});

function handleRedraw(entryId) {
  if (isRolling) return;
  const target = state.history.find(h => h.id === entryId);
  if (!target || target.status === 'void') return;
  if (state.pool.length === 0) {
    showNotice('籤箱已空，無法補抽');
    return;
  }
  pendingAbsence = target;
  const isSingleBatch = state.lastBatchIds.length === 1;
  showNotice(`為「${target.name}」補抽 1 位，揭曉時一併標記缺席`);
  runRollAnimation(1, true, isSingleBatch);
}

function handleUndoLastDraw() {
  if (isRolling || state.lastBatchIds.length === 0) return;
  const targets = state.lastBatchIds
    .map(id => state.history.find(h => h.id === id))
    .filter(Boolean);
  if (targets.length === 0 || targets.some(t => t.status === 'void' || t.isRedraw)) return;

  const btn = el('undoDrawBtn');
  const now = Date.now();
  if (now > confirmUndoUntil) {
    confirmUndoUntil = now + 4000;
    btn.classList.add('confirming');
    btn.textContent = '再按一次放回籤箱';
    if (undoConfirmTimer) clearTimeout(undoConfirmTimer);
    undoConfirmTimer = setTimeout(() => {
      if (Date.now() >= confirmUndoUntil) {
        btn.classList.remove('confirming');
        btn.textContent = '撤銷這輪';
      }
    }, 4100);
    return;
  }

  const targetIds = new Set(targets.map(t => t.id));
  for (const t of targets) {
    state.pool.push(t.name);
  }
  state.history = state.history.filter(h => !targetIds.has(h.id));
  state.lastBatchIds = [];
  const maxOrder = state.history.reduce((acc, h) => Math.max(acc, h.order), 0);
  state.nextOrder = maxOrder + 1;
  resetConfirmButtons();
  saveState();
  renderStage();
  showToast(`已撤銷 ${targets.length} 位並放回籤箱`);
}

// --- Round, List & History Modals ---
function openRoundModal() {
  el('prizeInput').value = state.prize;
  renderBatchButtons();
  roundDialog.showModal();
}

function openListModal() {
  el('namesInput').value = state.rawText;
  updateListDialogStats();
  resetConfirmButtons();
  listDialog.showModal();
}

function openHistoryModal() {
  el('copyFallback').hidden = true;
  resetConfirmButtons();
  renderStage();
  historyDialog.showModal();
}

function applyListChanges() {
  cancelActiveRoll();
  const raw = el('namesInput').value;
  const names = parseLines(raw);
  state.rawText = raw;

  // Preserve already drawn names by removing one occurrence per historical entry
  const remaining = names.slice();
  for (const h of state.history) {
    const idx = remaining.indexOf(h.name);
    if (idx !== -1) remaining.splice(idx, 1);
  }
  state.pool = remaining;
  state.totalCount = names.length;

  saveState();
  renderStage();
  listDialog.close();
  showNotice(`已套用名單，箱內剩 ${state.pool.length} 張籤`);
}

function resetPoolToFull() {
  const now = Date.now();
  const btn = el('resetPoolBtn');
  if (now > confirmResetUntil) {
    confirmResetUntil = now + 4000;
    btn.classList.add('confirming');
    btn.textContent = '再按一次確認重放（將清空紀錄）';
    if (resetConfirmTimer) clearTimeout(resetConfirmTimer);
    resetConfirmTimer = setTimeout(() => {
      if (Date.now() >= confirmResetUntil) {
        btn.classList.remove('confirming');
        btn.textContent = '全部重放進籤箱';
      }
    }, 4100);
    return;
  }
  cancelActiveRoll();
  const raw = el('namesInput').value;
  const names = parseLines(raw);
  state.rawText = raw;
  state.pool = names.slice();
  state.totalCount = names.length;
  state.history = [];
  state.lastBatchIds = [];
  state.nextOrder = 1;
  resetConfirmButtons();
  saveState();
  renderStage();
  listDialog.close();
  showNotice(`已將 ${names.length} 張籤全部重放進摸彩箱`);
}

function clearHistoryWithConfirm(btn) {
  if (state.history.length === 0) return;
  const now = Date.now();
  if (now > confirmClearUntil) {
    confirmClearUntil = now + 4000;
    btn.classList.add('confirming');
    btn.textContent = '再按一次確認清空';
    if (clearConfirmTimer) clearTimeout(clearConfirmTimer);
    clearConfirmTimer = setTimeout(() => {
      if (Date.now() >= confirmClearUntil) {
        btn.classList.remove('confirming');
        btn.textContent = '清空紀錄';
      }
    }, 4100);
    return;
  }
  cancelActiveRoll();
  state.history = [];
  state.lastBatchIds = [];
  state.nextOrder = 1;
  resetConfirmButtons();
  saveState();
  renderStage();
  showNotice('已清空中獎紀錄');
}

function formatHistoryText(includeVoid = false) {
  if (state.history.length === 0) return '';
  if (includeVoid) {
    const lines = state.history.map(item => {
      const num = `#${String(item.order).padStart(2, '0')}`;
      const prize = item.prize ? `[${item.prize}] ` : '';
      const suffix = item.status === 'void' ? '（缺席・已補抽）' : (item.isRedraw ? '（補抽）' : '');
      return `${num} ${prize}${item.name}${suffix}`;
    });
    return `【舞台抽獎 完整紀錄】\n${lines.join('\n')}`;
  }

  const valid = state.history.filter(item => item.status !== 'void');
  if (valid.length === 0) return '';

  const hasAnyPrize = valid.some(item => Boolean(item.prize));
  if (!hasAnyPrize) {
    const lines = valid.map((item, idx) => `${idx + 1}. ${item.name}`);
    return `【得獎名單】\n${lines.join('\n')}\n\n— 舞台抽獎`;
  }

  const groups = new Map();
  for (const item of valid) {
    const key = item.prize || '自由抽獎';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item.name);
  }

  const sections = [];
  for (const [prize, names] of groups.entries()) {
    const list = names.map((name, idx) => `${idx + 1}. ${name}`).join('\n');
    sections.push(`▸ ${prize}（${names.length} 位）\n${list}`);
  }
  return `【得獎名單】\n\n${sections.join('\n\n')}\n\n— 舞台抽獎`;
}

async function copyHistory(showFallbackInModal, includeVoid = false) {
  if (!currentBox()) return;
  const text = formatHistoryText(includeVoid);
  if (!text) {
    showToast('目前沒有中獎紀錄可複製');
    return;
  }
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw Error('no clipboard');
    await navigator.clipboard.writeText(text);
    showToast(includeVoid ? '已複製完整紀錄（含作廢）' : '已複製公告版得獎名單');
  } catch {
    if (showFallbackInModal) {
      el('copyFallbackText').value = text;
      el('copyFallback').hidden = false;
      el('copyFallbackText').select();
    } else {
      openHistoryModal();
      el('copyFallbackText').value = text;
      el('copyFallback').hidden = false;
      el('copyFallbackText').select();
    }
  }
}

// --- R053 Share (Clean public URL only, zero participant data) ---
function showShareFallback() {
  const bar = el('shareFallbackBar');
  const input = el('shareFallbackInput');
  input.value = SHARE_URL;
  bar.hidden = false;
  input.focus();
  input.select();
}

async function handleShare() {
  const t = getTexts();
  const payload = {
    title: t.shareTitle || 'Stage Draw',
    text: t.shareText || '',
    url: SHARE_URL
  };
  if (navigator.share) {
    try {
      await navigator.share(payload);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw Error('no clipboard');
    await navigator.clipboard.writeText(SHARE_URL);
    showToast(t.shareCopied || '已複製分享連結');
  } catch {
    showShareFallback();
  }
}

// --- Fullscreen ---
function setupFullscreen() {
  const btn = el('fullscreenBtn');
  if (!document.fullscreenEnabled) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  const sync = () => {
    const active = Boolean(document.fullscreenElement);
    document.documentElement.classList.toggle('is-fullscreen', active);
    btn.textContent = active ? '退出全螢幕' : '全螢幕';
  };
  btn.onclick = async event => {
    if (event && event.detail > 0) btn.blur();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
    sync();
  };
  document.addEventListener('fullscreenchange', sync);
  sync();
}

// --- Event Bindings ---
el('drawBtn').onclick = handleDrawButton;
el('shareBtn').onclick = event => {
  if (event && event.detail > 0) el('shareBtn').blur();
  handleShare();
};
el('shareFallbackClose').onclick = () => { el('shareFallbackBar').hidden = true; };

el('redrawSingleBtn').onclick = guardBox(() => {
  const id = el('redrawSingleBtn').dataset.entryId;
  if (id) handleRedraw(id);
});
el('undoDrawBtn').onclick = guardBox(handleUndoLastDraw);

el('prizeHeading').onclick = event => {
  if (event && event.detail > 0) el('prizeHeading').blur();
  openRoundModal();
};
el('roundDoneBtn').onclick = () => roundDialog.close();

el('prizeInput').oninput = guardBox(() => {
  state.prize = el('prizeInput').value.trim().slice(0, 60);
  saveState();
  renderStage();
});

el('prizeInput').onkeydown = event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    roundDialog.close();
  }
};

el('customBatchInput').oninput = guardBox(() => {
  const raw = el('customBatchInput').value.trim();
  if (!raw) return;
  state.batchSize = clampBatch(raw);
  renderBatchButtons();
  saveState();
  renderStage();
});

el('customBatchInput').onchange = guardBox(() => {
  state.batchSize = clampBatch(el('customBatchInput').value);
  el('customBatchInput').value = String(state.batchSize);
  renderBatchButtons();
  saveState();
  renderStage();
});

el('customBatchInput').onkeydown = event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    roundDialog.close();
  }
};

el('openListTop').onclick = openListModal;
el('openListMobile').onclick = openListModal;
el('emptyOpenList').onclick = openListModal;
el('openHistoryMobile').onclick = openHistoryModal;

listDialog.addEventListener('close', resetConfirmButtons);
historyDialog.addEventListener('close', resetConfirmButtons);

el('loadSampleBtn').onclick = guardBox(() => {
  cancelActiveRoll();
  state.rawText = SAMPLE_NAMES.join('\n');
  state.pool = SAMPLE_NAMES.slice();
  state.totalCount = SAMPLE_NAMES.length;
  state.history = [];
  state.lastBatchIds = [];
  state.nextOrder = 1;
  saveState();
  renderStage();
  showNotice(`已載入 ${SAMPLE_NAMES.length} 位範例名單`);
});

el('namesInput').oninput = updateListDialogStats;

el('dedupeBtn').onclick = () => {
  const unique = [...new Set(parseLines(el('namesInput').value))];
  el('namesInput').value = unique.join('\n');
  updateListDialogStats();
};

el('batchSelector').onclick = guardBox(event => {
  const btn = event.target.closest('.seg-btn');
  if (!btn) return;
  state.batchSize = clampBatch(btn.dataset.batch);
  el('customBatchInput').value = String(state.batchSize);
  renderBatchButtons();
  saveState();
  renderStage();
});

el('applyListBtn').onclick = guardBox(applyListChanges);
el('resetPoolBtn').onclick = guardBox(resetPoolToFull);

el('copySideBtn').onclick = event => {
  if (event && event.detail > 0) el('copySideBtn').blur();
  copyHistory(false, false);
};
el('copyModalBtn').onclick = () => copyHistory(true, false);
el('copyFullModalBtn').onclick = () => copyHistory(true, true);
el('clearSideBtn').onclick = guardBox(() => clearHistoryWithConfirm(el('clearSideBtn')));
el('clearModalBtn').onclick = guardBox(() => clearHistoryWithConfirm(el('clearModalBtn')));

el('toggleSideBtn').onclick = event => {
  if (event && event.detail > 0) el('toggleSideBtn').blur();
  prefs.sideOpen = !prefs.sideOpen;
  savePrefs();
  applySideToggle();
};

// Preferences inside Help Dialog
el('prefMode').value = prefs.mode;
el('prefTheme').value = prefs.theme;
el('prefSound').value = prefs.sound;

el('prefMode').onchange = () => {
  if (VALID_MODES.includes(el('prefMode').value)) {
    prefs.mode = el('prefMode').value;
    savePrefs();
  }
};
el('prefTheme').onchange = () => {
  if (VALID_THEMES.includes(el('prefTheme').value)) {
    prefs.theme = el('prefTheme').value;
    savePrefs();
    applyTheme();
  }
};
el('prefSound').onchange = () => {
  if (VALID_SOUNDS.includes(el('prefSound').value)) {
    prefs.sound = el('prefSound').value;
    savePrefs();
  }
};
el('testSoundBtn').onclick = () => playTone('test');

// Keyboard shortcuts (? opens Help, Space / Enter draws, Esc handled by native dialog)
document.addEventListener('keydown', event => {
  if (event.defaultPrevented) return;
  if (helpDialog.open || roundDialog.open || listDialog.open || historyDialog.open) return;
  const activeEl = document.activeElement;
  const tag = activeEl?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key === '?') {
    event.preventDefault();
    helpDialog.showModal();
    return;
  }
  if (event.repeat) return;
  if (event.code === 'Space') {
    if (tag === 'BUTTON' && activeEl === el('drawBtn')) return;
    event.preventDefault();
    handleDrawButton();
    return;
  }
  if (tag === 'BUTTON') return;
  if (event.key === 'Enter') {
    event.preventDefault();
    handleDrawButton();
  }
});

// --- Init ---
applyTheme();
applySideToggle();
setupFullscreen();
renderStage();

;(() => {
  const b = typeof document !== 'undefined' && document.getElementById('helpShareApp');
  if (!b || b.dataset.boundShareApp) return;
  b.dataset.boundShareApp = '1';
  b.addEventListener('click', async () => {
    const u = (location.protocol === 'http:' || location.protocol === 'https:') ? (location.origin + location.pathname) : location.href;
    const title = document.title || '';
    try {
      if (navigator.share) { await navigator.share({ title, url: u }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(u); } catch { window.prompt('URL', u); }
  });
})();
