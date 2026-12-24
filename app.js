'use strict';

const el = id => document.getElementById(id);
const STORAGE_LANG = 'stage-draw.language';
const STORAGE_STATE = 'stage-draw.state.v1';
const STORAGE_PREFS = 'stage-draw.prefs.v1';

const SAMPLE_NAMES = [
  '陳怡君', '林志明', '黃雅婷', '張家豪',
  '李佳穎', '王俊傑', '吳佩珊', '劉冠宇',
  '蔡欣怡', '楊宗翰', '許雅雯', '鄭宇軒'
];

const language = el('language');
const helpDialog = el('helpDialog');
const listDialog = el('listDialog');
const historyDialog = el('historyDialog');

// --- Language & Release ---
let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(STORAGE_LANG)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function translate() {
  const code = choice || detectLanguage(navigator.languages, navigator.language);
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    if (el(id)) el(id).setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = t[node.dataset.text];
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

// --- App State ---
const defaultPrefs = {
  mode: 'auto',      // 'auto' | 'manual' | 'instant'
  theme: 'light',    // 'light' | 'dark'
  sound: 'off',      // 'off' | 'on'
  sideOpen: true
};

const defaultState = {
  rawText: '',
  totalCount: 0,
  pool: [],          // remaining names in acrylic box
  history: [],       // [{ id, order, name, prize, status: 'won'|'void', isRedraw }]
  lastBatchIds: [],  // ids from the latest draw
  prize: '',
  batchSize: 1,
  nextOrder: 1
};

let prefs = loadJSON(STORAGE_PREFS, defaultPrefs);
let state = loadJSON(STORAGE_STATE, defaultState);
let isRolling = false;
let rollTimer = null;
let manualPendingPick = null;
let confirmResetUntil = 0;
let confirmClearUntil = 0;
let noticeTimer = null;
let audioCtx = null;

// Guard for site.js update reload check
function isDrawBusy() {
  return isRolling || state.history.length > 0;
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(fallback), ...parsed };
  } catch {
    return structuredClone(fallback);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_STATE, JSON.stringify(state));
  } catch {
    showNotice('本機空間不足，無法自動儲存');
  }
}

function savePrefs() {
  try {
    localStorage.setItem(STORAGE_PREFS, JSON.stringify(prefs));
  } catch {}
}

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

  el('prizeHeading').textContent = state.prize ? `本輪：${state.prize}` : '自由抽獎';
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

  if (!el('cardResult').hidden) {
    const winnersWrap = el('resultWinners');
    winnersWrap.innerHTML = '';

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
          rbtn.textContent = '缺席補抽';
          rbtn.onclick = () => handleRedraw(entry.id);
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
    if (prefs.mode === 'manual') {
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
      const picks = pickFromPool(count);
      finalizeDraw(picks, isRedraw, replaceBatch);
    }
  };
  nextStep();
}

function stopManualRoll() {
  if (!isRolling || !manualPendingPick) return;
  clearTimeout(rollTimer);
  const { count, isRedraw, replaceBatch } = manualPendingPick;
  const picks = pickFromPool(count);
  finalizeDraw(picks, isRedraw, replaceBatch);
}

function handleDrawButton() {
  if (isRolling) {
    if (prefs.mode === 'manual') stopManualRoll();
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
}

function handleRedraw(entryId) {
  if (isRolling) return;
  const target = state.history.find(h => h.id === entryId);
  if (!target || target.status === 'void') return;
  if (state.pool.length === 0) {
    showNotice('籤箱已空，無法補抽');
    return;
  }
  target.status = 'void';
  const isSingleBatch = state.lastBatchIds.length === 1;
  saveState();
  showNotice(`已標記「${target.name}」缺席，立即補抽 1 位`);
  runRollAnimation(1, true, isSingleBatch);
}

// --- List & History Modals ---
function openListModal() {
  el('prizeInput').value = state.prize;
  el('namesInput').value = state.rawText;
  renderBatchButtons();
  updateListDialogStats();
  confirmResetUntil = 0;
  el('resetPoolBtn').classList.remove('confirming');
  el('resetPoolBtn').textContent = '全部重放進籤箱';
  listDialog.showModal();
}

function openHistoryModal() {
  el('copyFallback').hidden = true;
  confirmClearUntil = 0;
  el('clearModalBtn').classList.remove('confirming');
  el('clearModalBtn').textContent = '清空紀錄';
  renderStage();
  historyDialog.showModal();
}

function applyListChanges() {
  const raw = el('namesInput').value;
  const names = parseLines(raw);
  state.prize = el('prizeInput').value.trim();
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
    return;
  }
  const raw = el('namesInput').value;
  const names = parseLines(raw);
  state.rawText = raw;
  state.prize = el('prizeInput').value.trim();
  state.pool = names.slice();
  state.totalCount = names.length;
  state.history = [];
  state.lastBatchIds = [];
  state.nextOrder = 1;
  confirmResetUntil = 0;
  btn.classList.remove('confirming');
  btn.textContent = '全部重放進籤箱';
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
    setTimeout(() => {
      if (Date.now() >= confirmClearUntil) {
        btn.classList.remove('confirming');
        btn.textContent = '清空紀錄';
      }
    }, 4100);
    return;
  }
  state.history = [];
  state.lastBatchIds = [];
  state.nextOrder = 1;
  confirmClearUntil = 0;
  btn.classList.remove('confirming');
  btn.textContent = '清空紀錄';
  saveState();
  renderStage();
  showNotice('已清空中獎紀錄');
}

function formatHistoryText() {
  if (state.history.length === 0) return '';
  const lines = state.history.map(item => {
    const num = `#${String(item.order).padStart(2, '0')}`;
    const prize = item.prize ? `[${item.prize}] ` : '';
    const suffix = item.status === 'void' ? '（缺席・已補抽）' : (item.isRedraw ? '（補抽）' : '');
    return `${num} ${prize}${item.name}${suffix}`;
  });
  return `【舞台抽獎 中獎紀錄】\n${lines.join('\n')}`;
}

async function copyHistory(btn, showFallbackInModal) {
  const text = formatHistoryText();
  if (!text) {
    showNotice('目前沒有中獎紀錄可複製');
    return;
  }
  const orig = btn.textContent;
  try {
    if (!navigator.clipboard || !navigator.clipboard.writeText) throw Error('no clipboard');
    await navigator.clipboard.writeText(text);
    btn.textContent = '已複製 ✓';
    setTimeout(() => { btn.textContent = orig; }, 1800);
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

// --- Fullscreen ---
function setupFullscreen() {
  const btn = el('fullscreenBtn');
  if (!document.fullscreenEnabled) {
    btn.hidden = true;
    return;
  }
  btn.hidden = false;
  const sync = () => {
    btn.textContent = document.fullscreenElement ? '退出全螢幕' : '全螢幕';
  };
  btn.onclick = async () => {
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
el('redrawSingleBtn').onclick = () => {
  const id = el('redrawSingleBtn').dataset.entryId;
  if (id) handleRedraw(id);
};

el('openListTop').onclick = openListModal;
el('openListMobile').onclick = openListModal;
el('emptyOpenList').onclick = openListModal;
el('openHistoryMobile').onclick = openHistoryModal;

el('loadSampleBtn').onclick = () => {
  state.rawText = SAMPLE_NAMES.join('\n');
  state.pool = SAMPLE_NAMES.slice();
  state.totalCount = SAMPLE_NAMES.length;
  state.history = [];
  state.lastBatchIds = [];
  state.nextOrder = 1;
  saveState();
  renderStage();
  showNotice(`已載入 ${SAMPLE_NAMES.length} 位範例名單`);
};

el('namesInput').oninput = updateListDialogStats;

el('dedupeBtn').onclick = () => {
  const unique = [...new Set(parseLines(el('namesInput').value))];
  el('namesInput').value = unique.join('\n');
  updateListDialogStats();
};

el('batchSelector').onclick = event => {
  const btn = event.target.closest('.seg-btn');
  if (!btn) return;
  state.batchSize = Number(btn.dataset.batch) || 1;
  renderBatchButtons();
  saveState();
  renderStage();
};

el('applyListBtn').onclick = applyListChanges;
el('resetPoolBtn').onclick = resetPoolToFull;

el('copySideBtn').onclick = () => copyHistory(el('copySideBtn'), false);
el('copyModalBtn').onclick = () => copyHistory(el('copyModalBtn'), true);
el('clearSideBtn').onclick = () => clearHistoryWithConfirm(el('clearSideBtn'));
el('clearModalBtn').onclick = () => clearHistoryWithConfirm(el('clearModalBtn'));

el('toggleSideBtn').onclick = () => {
  prefs.sideOpen = !prefs.sideOpen;
  savePrefs();
  applySideToggle();
};

// Preferences inside Help Dialog
el('prefMode').value = prefs.mode;
el('prefTheme').value = prefs.theme;
el('prefSound').value = prefs.sound;

el('prefMode').onchange = () => {
  prefs.mode = el('prefMode').value;
  savePrefs();
};
el('prefTheme').onchange = () => {
  prefs.theme = el('prefTheme').value;
  savePrefs();
  applyTheme();
};
el('prefSound').onchange = () => {
  prefs.sound = el('prefSound').value;
  savePrefs();
};
el('testSoundBtn').onclick = () => playTone('test');

// Keyboard shortcut (Space / Enter on stage)
document.addEventListener('keydown', event => {
  if (helpDialog.open || listDialog.open || historyDialog.open) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
  if (event.code === 'Space' || event.key === 'Enter') {
    event.preventDefault();
    handleDrawButton();
  }
});

// --- Init ---
el('moreAppsLink')?.setAttribute('href', 'https://peterkuo.github.io/webApps/');
applyTheme();
applySideToggle();
setupFullscreen();
renderStage();
