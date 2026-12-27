/* ============================================================
   app core: state (localStorage), helpers, router
   The tutor reads the steps straight from QUESTIONS[i].steps.
   No AI calls anywhere: to plug an LLM later, replace explain()
   and hint() with a fetch to your model; everything else stays.
   ============================================================ */
const KEY = 'stats50.progress.v1';
const STATUS = [
  { k: 'new',        label: 'لم يبدأ' },
  { k: 'learning',   label:/* ============================================================
   app core: state (localStorage), helpers, router
   The tutor reads the steps straight from QUESTIONS[i].steps.
   No AI calls anywhere: to plug an LLM later, replace explain()
   and hint() with a fetch to your model; everything else stays.
   ============================================================ */
const KEY = 'stats50.progress.v1';
const STATUS = [
  { k: 'new',        label: 'لم يبدأ' },
  { k: 'learning',   label: 'قيد التعلم' },
  { k: 'understood', label: 'تم فهمه' },
  { k: 'review',     label: 'يحتاج مراجعة' },
  { k: 'solved',     label: 'حُلّ بنفسي' }
];
const STATUS_LABEL = Object.fromEntries(STATUS.map(s => [s.k, s.label]));
const DIFF = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };

const DEFAULT_STATE = () => ({ v: 1, status: {}, step: {}, last: { view: 'home', id: null }, topic: 'all', diff: 'all', scroll: 0, best: 0, plays: 0 });

let S = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_STATE();
    const p = JSON.parse(raw);
    const base = DEFAULT_STATE();
    return Object.assign(base, p, { status: p.status || {}, step: p.step || {}, last: Object.assign(base.last, p.last || {}) });
  } catch (e) { return DEFAULT_STATE(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('مش قادر أحفظ التقدم على المتصفح ده'); }
}
function st(id) { return S.status[id] || 'new'; }
function stepOf(id) { return Math.min(S.step[id] || 0, QUESTIONS[id - 1].steps.length - 1); }
function isDone(id) { const s = st(id); return s === 'understood' || s === 'solved'; }

function counts() {
  const c = { new: 0, learning: 0, understood: 0, review: 0, solved: 0 };
  QUESTIONS.forEach(q => { c[st(q.id)]++; });
  const done = c.understood + c.solved;
  return Object.assign(c, { done, total: QUESTIONS.length, pct: Math.round(done / QUESTIONS.length * 100) });
}

/* --- text helpers --- */
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
/* ---- rich text: Arabic runs as RTL paragraphs, formulas as their own LTR blocks ---- */
const MATHCH = /[0-9A-Za-z_^()\[\]{}<>|+\-*\/=.,:%]/;
function groupRuns(line) {
  const raw = []; let type = null, buf = '';
  for (let i = 0; i < line.length; i++) {
    let ch = line[i], t;
    if (/\s/.test(ch)) {
      let k = i, nx = '';
      while (k < line.length && /\s/.test(line[k])) k++;
      nx = line[k] || '';
      t = nx && MATHCH.test(nx) ? 'm' : 'a';
    } else t = MATHCH.test(ch) ? 'm' : 'a';
    if (t !== type && buf) { raw.push({ t: type, v: buf }); buf = ''; }
    type = t; buf += ch;
  }
  if (buf) raw.push({ t: type, v: buf });
  const merged = [];
  raw.forEach(r => {
    const last = merged[merged.length - 1];
    if (last && last.t === r.t) last.v += r.v; else merged.push({ t: r.t, v: r.v });
  });
  return merged;
}
const pureSymbols = t => !/[A-Za-z0-9=]/.test(t);
function mergeRuns(rs) {
  const out = [];
  rs.forEach(r => {
    const prev = out[out.length - 1];
    if (r.t === 'm' && pureSymbols(r.v) && prev && prev.t === 'a') { prev.v += r.v; return; }
    if (prev && prev.t === r.t) { prev.v += r.v; return; }
    out.push({ t: r.t, v: r.v });
  });
  return out;
}
function inlineNums(html) {
  return html.replace(/(\d+(?:[.,]\d+)?)/g, '<span class="inline-n">$1</span>');
}
function richLine(line) {
  let html = '', prevWasAr = false;
  mergeRuns(groupRuns(line)).forEach(r => {
    let t = r.v.trim();
    if (!t) return;
    if (r.t === 'a') {
      t = t.replace(/^[،,؛;]\s*/, '').replace(/\s*[،,]\s*$/, '');
      if (!t) return;
      html += '<p class="ar">' + inlineNums(esc(t)) + '</p>'; prevWasAr = true; return;
    }
    if (/[A-Za-z]/.test(t) || /=/.test(t)) {
      if (prevWasAr) t = t.replace(/^[=:]\s*/, '');
      if (!t) return;
      html += '<div class="fblock">' + esc(t) + '</div>';
    } else {
      html += '<span class="inline-n">' + esc(t) + '</span> ';
    }
    prevWasAr = false;
  });
  return html;
}
function rich(text) {
  return String(text).split('\n').map(l => l.trim()).filter(Boolean).map(richLine).join('');
}
function inlineText(text) { return inlineNums(esc(String(text))); }

const qById = id => QUESTIONS.find(q => q.id === Number(id));
const topicCounts = () => {
  const m = new Map();
  QUESTIONS.forEach(q => {
    if (!m.has(q.topic)) m.set(q.topic, { n: 0, done: 0, ids: [] });
    const t = m.get(q.topic); t.n++; t.ids.push(q.id); if (isDone(q.id)) t.done++;
  });
  return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ar'));
};

let toastT;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
}

/* --- router: #/home | #/list | #/q/<id> | #/laws | #/game --- */
const app = document.getElementById('app');
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
function parseHash() {
  const h = (location.hash || '#/home').replace(/^#\/?/, '');
  const [view, arg] = h.split('/');
  if (view === 'q' && arg) return { view: 'q', id: Number(arg) };
  if (['home', 'list', 'laws', 'game'].includes(view)) return { view };
  return { view: 'home' };
}
function render() {
  const r = parseHash();
  S.last.view = r.view; if (r.id) S.last.id = r.id; save();
  document.querySelectorAll('#tabs button').forEach(b => {
    const v = b.dataset.view;
    b.classList.toggle('on', v === r.view || (r.view === 'q' && v === 'list'));
  });
  if (r.view === 'q') renderQuestion(r.id);
  else if (r.view === 'list') renderList();
  else if (r.view === 'laws') renderLaws();
  else if (r.view === 'game') renderGame();
  else renderHome();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}
window.addEventListener('hashchange', render);
document.getElementById('tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  go('#/' + b.dataset.view);
});

/* ---- number colours: a given number keeps its colour everywhere ---- */
const PALETTE = ['--n1','--n2','--n3','--n4','--n5','--n6'];
const normNum = t => String(t).replace(',', '.');
function numMap(q) {
  const toks = [];
  (String(q.question).match(/\d+(?:[.,]\d+)?/g) || []).forEach(t => {
    const k = normNum(t);
    if (!toks.includes(k) && toks.length < 6) toks.push(k);
  });
  const m = {};
  toks.forEach((t, i) => { m[t] = PALETTE[i % PALETTE.length]; });
  return m;
}
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function paintNums(text, map) {
  const keys = Object.keys(map || {});
  const out = esc(String(text));
  if (!keys.length) return out;
  const re = new RegExp('(?<![\\d.,])(' + keys.sort((a, b) => b.length - a.length).map(escRe).join('|') + ')(?![\\d.,])', 'g');
  return out.replace(re, m => '<span class="inline-n" style="color:var(' + map[m] + ')">' + m + '</span>');
}
function stepAnswer(body) {
  const nums = String(body).match(/\d+(?:[.,]\d+)?/g) || [];
  return nums.length ? normNum(nums[nums.length - 1]) : null;
}
function maskLast(text, token) {
  if (!token) return { text, masked: false };
  const re = new RegExp('(?<![\\d.,])' + escRe(token) + '(?![\\d.,])', 'g');
  let last = -1, m;
  while ((m = re.exec(text)) !== null) last = m.index;
  if (last < 0) return { text, masked: false };
  return { text: text.slice(0, last) + '؟' + text.slice(last + token.length), masked: true };
}
/* ---- speech ---- */
let AR_VOICE = null, VOICES_READY = false;
function pickVoice() {
  const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  AR_VOICE = vs.find(v => /^ar/i.test(v.lang)) || null;
  VOICES_READY = true;
  return AR_VOICE;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = () => { pickVoice(); if (typeof paintQuestion === 'function' && CUR) paintQuestion(); };
}
function speakLines(lines, stepEl) {
  if (!window.speechSynthesis || !AR_VOICE) return;
  speechSynthesis.cancel();
  lines.forEach((ln, i) => {
    const u = new SpeechSynthesisUtterance(ln);
    u.voice = AR_VOICE; u.lang = AR_VOICE.lang; u.rate = 0.95;
    u.onstart = () => {
      stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking'));
      const el = stepEl.querySelector('[data-line="' + i + '"]');
      if (el) el.classList.add('speaking');
    };
    u.onend = () => { if (i === lines.length - 1) stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking')); };
    speechSynthesis.speak(u);
  });
}

/* fix runs: Arabic-bearing runs are prose, brackets move to the Arabic side */
function fixRuns(rs) {
  const out = rs.map(r => ({ t: r.t, v: r.v.trim() })).filter(r => r.v);
  for (let i = 0; i < out.length; i++) {
    const r = out[i];
    if (r.t !== 'm') continue;
    const cnt = (v, c) => (v.match(new RegExp('\\' + c, 'g')) || []).length;
    while (cnt(r.v, '(') > cnt(r.v, ')') && /\($/.test(r.v)) {
      const nx = out[i + 1];
      if (!nx || nx.t !== 'a') break;
      r.v = r.v.replace(/\s*\($/, '').trim();
      nx.v = '(' + nx.v.trim();
    }
    while (cnt(r.v, ')') > cnt(r.v, '(') && /^\)/.test(r.v)) {
      const pv = out[i - 1];
      if (!pv || pv.t !== 'a') break;
      r.v = r.v.replace(/^\s*\)/, '').trim();
      pv.v = pv.v.trim() + ')';
    }
  }
  for (let i = 0; i < out.length; i++) {
    const r = out[i];
    if (r.t !== 'm') continue;
    const trail = r.v.match(/[.:،,;!?]+$/);
    if (trail) {
      const nx = out[i + 1];
      if (nx && nx.t === 'a') { r.v = r.v.slice(0, -trail[0].length).trim(); nx.v = trail[0] + ' ' + nx.v.trim(); }
    }
    const lead = r.v.match(/^[.:،,;!?]+/);
    if (lead) {
      const pv = out[i - 1];
      if (pv && pv.t === 'a') { r.v = r.v.slice(lead[0].length).trim(); pv.v = pv.v.trim() + lead[0]; }
    }
  }
  out.forEach(r => { if (/[\u0600-\u06FF]/.test(r.v)) r.t = 'a'; });
  return out.filter(r => r.v);
}
function lineItems(line) {
  return fixRuns(mergeRuns(groupRuns(line)).map(r => ({ t: r.t, v: r.v.trim() })));
}
/* Arabic paragraph: Latin and bracketed number lists isolated inline, never reordered */
function paintAr(text, map) {
  let s = String(text).replace(/^([\u0621-\u064A])\s*\)\s*/, '\u0001$1) ');
  const re = /(\([^()]*\)|\d+(?:[.,]\d+)?(?:\s*[,،]\s*\d+(?:[.,]\d+)?)+|[A-Za-z][A-Za-z0-9_.^]*|\d+(?:[.,]\d+)?)/g;
  let out = '', last = 0, m;
  while ((m = re.exec(s)) !== null) {
    const unit = m[0];
    if (/[\u0600-\u06FF]/.test(unit)) continue;
    if (m.index > last) out += paintNums(s.slice(last, m.index), map);
    const cls = /^\(.*\)$/.test(unit) ? 'lat lat-list' : 'lat';
    out += '<bdi class="' + cls + '" dir="ltr">' + paintNums(unit, map) + '</bdi>';
    last = m.index + unit.length;
  }
  out += paintNums(s.slice(last), map);
  out = out.replace(/\u0001([\u0621-\u064A])\)/g, '<bdi class="optlab" dir="rtl">$1)</bdi>');
  return out;
}
/* board blocks: Arabic lines and formula blocks, in order, no script mixing */
function boardBlocks(body) {
  const out = [];
  String(body).split('\n').flatMap(l => String(l).split(/\s+\|\s+/)).map(l => l.trim()).filter(Boolean).forEach(line => {
    let cur = '';
    const flush = () => {
      const t = cur.replace(/^[،,؛;:\s]+/, '').replace(/\s*[،,]\s*$/, '').trim();
      if (t) out.push({ k: 'ar', v: t });
      cur = '';
    };
    lineItems(line).forEach(r => {
      if (r.t === 'a') { cur += (cur ? ' ' : '') + r.v; return; }
      const isF = /=/.test(r.v) || (/[A-Za-z]/.test(r.v) && r.v.length > 4);
      if (isF) { flush(); out.push({ k: 'f', v: r.v.replace(/^[=:]\s*/, '') }); }
      else cur += (cur ? ' ' : '') + r.v;
    });
    flush();
  });
  return out.filter(b => b.v);
}
/* ============================================================
   app core: state (localStorage), helpers, router
   The tutor reads the steps straight from QUESTIONS[i].steps.
   No AI calls anywhere: to plug an LLM later, replace explain()
   and hint() with a fetch to your model; everything else stays.
   ============================================================ */
const KEY = 'stats50.progress.v1';
const STATUS = [
  { k: 'new',        label: 'لم يبدأ' },
  { k: 'learning',   label: 'قيد التعلم' },
  { k: 'understood', label: 'تم فهمه' },
  { k: 'review',     label: 'يحتاج مراجعة' },
  { k: 'solved',     label: 'حُلّ بنفسي' }
];
const STATUS_LABEL = Object.fromEntries(STATUS.map(s => [s.k, s.label]));
const DIFF = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };

const DEFAULT_STATE = () => ({ v: 1, status: {}, step: {}, last: { view: 'home', id: null }, topic: 'all', diff: 'all', scroll: 0, best: 0, plays: 0 });

let S = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_STATE();
    const p = JSON.parse(raw);
    const base = DEFAULT_STATE();
    return Object.assign(base, p, { status: p.status || {}, step: p.step || {}, last: Object.assign(base.last, p.last || {}) });
  } catch (e) { return DEFAULT_STATE(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('مش قادر أحفظ التقدم على المتصفح ده'); }
}
function st(id) { return S.status[id] || 'new'; }
function stepOf(id) { return Math.min(S.step[id] || 0, QUESTIONS[id - 1].steps.length - 1); }
function isDone(id) { const s = st(id); return s === 'understood' || s === 'solved'; }

function counts() {
  const c = { new: 0, learning: 0, understood: 0, review: 0, solved: 0 };
  QUESTIONS.forEach(q => { c[st(q.id)]++; });
  const done = c.understood + c.solved;
  return Object.assign(c, { done, total: QUESTIONS.length, pct: Math.round(done / QUESTIONS.length * 100) });
}

/* --- text helpers --- */
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
/* ---- rich text: Arabic runs as RTL paragraphs, formulas as their own LTR blocks ---- */
const MATHCH = /[0-9A-Za-z_^()\[\]{}<>|+\-*\/=.,:%]/;
function groupRuns(line) {
  const raw = []; let type = null, buf = '';
  for (let i = 0; i < line.length; i++) {
    let ch = line[i], t;
    if (/\s/.test(ch)) {
      let k = i, nx = '';
      while (k < line.length && /\s/.test(line[k])) k++;
      nx = line[k] || '';
      t = nx && MATHCH.test(nx) ? 'm' : 'a';
    } else t = MATHCH.test(ch) ? 'm' : 'a';
    if (t !== type && buf) { raw.push({ t: type, v: buf }); buf = ''; }
    type = t; buf += ch;
  }
  if (buf) raw.push({ t: type, v: buf });
  const merged = [];
  raw.forEach(r => {
    const last = merged[merged.length - 1];
    if (last && last.t === r.t) last.v += r.v; else merged.push({ t: r.t, v: r.v });
  });
  return merged;
}
const pureSymbols = t => !/[A-Za-z0-9=]/.test(t);
function mergeRuns(rs) {
  const out = [];
  rs.forEach(r => {
    const prev = out[out.length - 1];
    if (r.t === 'm' && pureSymbols(r.v) && prev && prev.t === 'a') { prev.v += r.v; return; }
    if (prev && prev.t === r.t) { prev.v += r.v; return; }
    out.push({ t: r.t, v: r.v });
  });
  return out;
}
function inlineNums(html) {
  return html.replace(/(\d+(?:[.,]\d+)?)/g, '<span class="inline-n">$1</span>');
}
function richLine(line) {
  let html = '', prevWasAr = false;
  mergeRuns(groupRuns(line)).forEach(r => {
    let t = r.v.trim();
    if (!t) return;
    if (r.t === 'a') {
      t = t.replace(/^[،,؛;]\s*/, '').replace(/\s*[،,]\s*$/, '');
      if (!t) return;
      html += '<p class="ar">' + inlineNums(esc(t)) + '</p>'; prevWasAr = true; return;
    }
    if (/[A-Za-z]/.test(t) || /=/.test(t)) {
      if (prevWasAr) t = t.replace(/^[=:]\s*/, '');
      if (!t) return;
      html += '<div class="fblock">' + esc(t) + '</div>';
    } else {
      html += '<span class="inline-n">' + esc(t) + '</span> ';
    }
    prevWasAr = false;
  });
  return html;
}
function rich(text) {
  return String(text).split('\n').map(l => l.trim()).filter(Boolean).map(richLine).join('');
}
function inlineText(text) { return inlineNums(esc(String(text))); }

const qById = id => QUESTIONS.find(q => q.id === Number(id));
const topicCounts = () => {
  const m = new Map();
  QUESTIONS.forEach(q => {
    if (!m.has(q.topic)) m.set(q.topic, { n: 0, done: 0, ids: [] });
    const t = m.get(q.topic); t.n++; t.ids.push(q.id); if (isDone(q.id)) t.done++;
  });
  return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ar'));
};

let toastT;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
}

/* --- router: #/home | #/list | #/q/<id> | #/laws | #/game --- */
const app = document.getElementById('app');
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
function parseHash() {
  const h = (location.hash || '#/home').replace(/^#\/?/, '');
  const [view, arg] = h.split('/');
  if (view === 'q' && arg) return { view: 'q', id: Number(arg) };
  if (['home', 'list', 'laws', 'game'].includes(view)) return { view };
  return { view: 'home' };
}
function render() {
  const r = parseHash();
  S.last.view = r.view; if (r.id) S.last.id = r.id; save();
  document.querySelectorAll('#tabs button').forEach(b => {
    const v = b.dataset.view;
    b.classList.toggle('on', v === r.view || (r.view === 'q' && v === 'list'));
  });
  if (r.view === 'q') renderQuestion(r.id);
  else if (r.view === 'list') renderList();
  else if (r.view === 'laws') renderLaws();
  else if (r.view === 'game') renderGame();
  else renderHome();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}
window.addEventListener('hashchange', render);
document.getElementById('tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  go('#/' + b.dataset.view);
});

/* ---- number colours: a given number keeps its colour everywhere ---- */
const PALETTE = ['--n1','--n2','--n3','--n4','--n5','--n6'];
const normNum = t => String(t).replace(',', '.');
function numMap(q) {
  const toks = [];
  (String(q.question).match(/\d+(?:[.,]\d+)?/g) || []).forEach(t => {
    const k = normNum(t);
    if (!toks.includes(k) && toks.length < 6) toks.push(k);
  });
  const m = {};
  toks.forEach((t, i) => { m[t] = PALETTE[i % PALETTE.length]; });
  return m;
}
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function paintNums(text, map) {
  const keys = Object.keys(map || {});
  const out = esc(String(text));
  if (!keys.length) return out;
  const re = new RegExp('(?<![\\d.,])(' + keys.sort((a, b) => b.length - a.length).map(escRe).join('|') + ')(?![\\d.,])', 'g');
  return out.replace(re, m => '<span class="inline-n" style="color:var(' + map[m] + ')">' + m + '</span>');
}
function stepAnswer(body) {
  const nums = String(body).match(/\d+(?:[.,]\d+)?/g) || [];
  return nums.length ? normNum(nums[nums.length - 1]) : null;
}
function maskLast(text, token) {
  if (!token) return { text, masked: false };
  const re = new RegExp('(?<![\\d.,])' + escRe(token) + '(?![\\d.,])', 'g');
  let last = -1, m;
  while ((m = re.exec(text)) !== null) last = m.index;
  if (last < 0) return { text, masked: false };
  return { text: text.slice(0, last) + '؟' + text.slice(last + token.length), masked: true };
}
/* ---- speech ---- */
let AR_VOICE = null, VOICES_READY = false;
function pickVoice() {
  const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  AR_VOICE = vs.find(v => /^ar/i.test(v.lang)) || null;
  VOICES_READY = true;
  return AR_VOICE;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = () => { pickVoice(); if (typeof paintQuestion === 'function' && CUR) paintQuestion(); };
}
function speakLines(lines, stepEl) {
  if (!window.speechSynthesis || !AR_VOICE) return;
  speechSynthesis.cancel();
  lines.forEach((ln, i) => {
    const u = new SpeechSynthesisUtterance(ln);
    u.voice = AR_VOICE; u.lang = AR_VOICE.lang; u.rate = 0.95;
    u.onstart = () => {
      stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking'));
      const el = stepEl.querySelector('[data-line="' + i + '"]');
      if (el) el.classList.add('speaking');
    };
    u.onend = () => { if (i === lines.length - 1) stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking')); };
    speechSynthesis.speak(u);
  });
}

/* fix runs: Arabic-bearing runs are prose, brackets move to the Arabic side */
function fixRuns(rs) {
  const out = rs.map(r => ({ t: r.t, v: r.v.trim() })).filter(r => r.v);
  for (let i = 0; i < out.length; i++) {
    const r = out[i];
    if (r.t !== 'm') continue;
    const cnt = (v, c) => (v.match(new RegExp('\\' + c, 'g')) || []).length;
    while (cnt(r.v, '(') > cnt(r.v, ')') && /\($/.test(r.v)) {
      const nx = out[i + 1];
      if (!nx || nx.t !== 'a') break;
      r.v = r.v.replace(/\s*\($/, '').trim();
      nx.v = '(' + nx.v.trim();
    }
    while (cnt(r.v, ')') > cnt(r.v, '(') && /^\)/.test(r.v)) {
      const pv = out[i - 1];
      if (!pv || pv.t !== 'a') break;
      r.v = r.v.replace(/^\s*\)/, '').trim();
      pv.v = pv.v.trim() + ')';
    }
  }
  out.forEach(r => { if (/[\u0600-\u06FF]/.test(r.v)) r.t = 'a'; });
  return out.filter(r => r.v);
}
function lineItems(line) {
  return fixRuns(mergeRuns(groupRuns(line)).map(r => ({ t: r.t, v: r.v.trim() })));
}
/* Arabic paragraph: Latin and bracketed number lists isolated inline, never reordered */
function paintAr(text, map) {
  const s = String(text);
  const re = /(\([^()]*\)|[A-Za-z][A-Za-z0-9_.^]*|\d+(?:[.,]\d+)?)/g;
  let out = '', last = 0, m;
  while ((m = re.exec(s)) !== null) {
    const unit = m[0];
    if (/[\u0600-\u06FF]/.test(unit)) continue;
    if (m.index > last) out += paintNums(s.slice(last, m.index), map);
    const cls = /^\(.*\)$/.test(unit) ? 'lat lat-list' : 'lat';
    out += '<bdi class="' + cls + '" dir="ltr">' + paintNums(unit, map) + '</bdi>';
    last = m.index + unit.length;
  }
  out += paintNums(s.slice(last), map);
  return out;
}
/* board blocks: Arabic lines and formula blocks, in order, no script mixing */
function boardBlocks(body) {
  const out = [];
  String(body).split('\n').flatMap(l => String(l).split(/\s+\|\s+/)).map(l => l.trim()).filter(Boolean).forEach(line => {
    let cur = '';
    const flush = () => {
      const t = cur.replace(/^[،,؛;:\s]+/, '').replace(/\s*[،,]\s*$/, '').trim();
      if (t) out.push({ k: 'ar', v: t });
      cur = '';
    };
    lineItems(line).forEach(r => {
      if (r.t === 'a') { cur += (cur ? ' ' : '') + r.v; return; }
      const isF = /=/.test(r.v) || (/[A-Za-z]/.test(r.v) && r.v.length > 4);
      if (isF) { flush(); out.push({ k: 'f', v: r.v.replace(/^[=:]\s*/, '') }); }
      else cur += (cur ? ' ' : '') + r.v;
    });
    flush();
  });
  return out.filter(b => b.v);
}
/* ============================================================
   app core: state (localStorage), helpers, router
   The tutor reads the steps straight from QUESTIONS[i].steps.
   No AI calls anywhere: to plug an LLM later, replace explain()
   and hint() with a fetch to your model; everything else stays.
   ============================================================ */
const KEY = 'stats50.progress.v1';
const STATUS = [
  { k: 'new',        label: 'لم يبدأ' },
  { k: 'learning',   label: 'قيد التعلم' },
  { k: 'understood', label: 'تم فهمه' },
  { k: 'review',     label: 'يحتاج مراجعة' },
  { k: 'solved',     label: 'حُلّ بنفسي' }
];
const STATUS_LABEL = Object.fromEntries(STATUS.map(s => [s.k, s.label]));
const DIFF = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };

const DEFAULT_STATE = () => ({ v: 1, status: {}, step: {}, last: { view: 'home', id: null }, topic: 'all', diff: 'all', scroll: 0, best: 0, plays: 0 });

let S = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_STATE();
    const p = JSON.parse(raw);
    const base = DEFAULT_STATE();
    return Object.assign(base, p, { status: p.status || {}, step: p.step || {}, last: Object.assign(base.last, p.last || {}) });
  } catch (e) { return DEFAULT_STATE(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('مش قادر أحفظ التقدم على المتصفح ده'); }
}
function st(id) { return S.status[id] || 'new'; }
function stepOf(id) { return Math.min(S.step[id] || 0, QUESTIONS[id - 1].steps.length - 1); }
function isDone(id) { const s = st(id); return s === 'understood' || s === 'solved'; }

function counts() {
  const c = { new: 0, learning: 0, understood: 0, review: 0, solved: 0 };
  QUESTIONS.forEach(q => { c[st(q.id)]++; });
  const done = c.understood + c.solved;
  return Object.assign(c, { done, total: QUESTIONS.length, pct: Math.round(done / QUESTIONS.length * 100) });
}

/* --- text helpers --- */
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
/* ---- rich text: Arabic runs as RTL paragraphs, formulas as their own LTR blocks ---- */
const MATHCH = /[0-9A-Za-z_^()\[\]{}<>|+\-*\/=.,:%]/;
function groupRuns(line) {
  const raw = []; let type = null, buf = '';
  for (let i = 0; i < line.length; i++) {
    let ch = line[i], t;
    if (/\s/.test(ch)) {
      let k = i, nx = '';
      while (k < line.length && /\s/.test(line[k])) k++;
      nx = line[k] || '';
      t = nx && MATHCH.test(nx) ? 'm' : 'a';
    } else t = MATHCH.test(ch) ? 'm' : 'a';
    if (t !== type && buf) { raw.push({ t: type, v: buf }); buf = ''; }
    type = t; buf += ch;
  }
  if (buf) raw.push({ t: type, v: buf });
  const merged = [];
  raw.forEach(r => {
    const last = merged[merged.length - 1];
    if (last && last.t === r.t) last.v += r.v; else merged.push({ t: r.t, v: r.v });
  });
  return merged;
}
const pureSymbols = t => !/[A-Za-z0-9=]/.test(t);
function mergeRuns(rs) {
  const out = [];
  rs.forEach(r => {
    const prev = out[out.length - 1];
    if (r.t === 'm' && pureSymbols(r.v) && prev && prev.t === 'a') { prev.v += r.v; return; }
    if (prev && prev.t === r.t) { prev.v += r.v; return; }
    out.push({ t: r.t, v: r.v });
  });
  return out;
}
function inlineNums(html) {
  return html.replace(/(\d+(?:[.,]\d+)?)/g, '<span class="inline-n">$1</span>');
}
function richLine(line) {
  let html = '', prevWasAr = false;
  mergeRuns(groupRuns(line)).forEach(r => {
    let t = r.v.trim();
    if (!t) return;
    if (r.t === 'a') {
      t = t.replace(/^[،,؛;]\s*/, '').replace(/\s*[،,]\s*$/, '');
      if (!t) return;
      html += '<p class="ar">' + inlineNums(esc(t)) + '</p>'; prevWasAr = true; return;
    }
    if (/[A-Za-z]/.test(t) || /=/.test(t)) {
      if (prevWasAr) t = t.replace(/^[=:]\s*/, '');
      if (!t) return;
      html += '<div class="fblock">' + esc(t) + '</div>';
    } else {
      html += '<span class="inline-n">' + esc(t) + '</span> ';
    }
    prevWasAr = false;
  });
  return html;
}
function rich(text) {
  return String(text).split('\n').map(l => l.trim()).filter(Boolean).map(richLine).join('');
}
function inlineText(text) { return inlineNums(esc(String(text))); }

const qById = id => QUESTIONS.find(q => q.id === Number(id));
const topicCounts = () => {
  const m = new Map();
  QUESTIONS.forEach(q => {
    if (!m.has(q.topic)) m.set(q.topic, { n: 0, done: 0, ids: [] });
    const t = m.get(q.topic); t.n++; t.ids.push(q.id); if (isDone(q.id)) t.done++;
  });
  return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ar'));
};

let toastT;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
}

/* --- router: #/home | #/list | #/q/<id> | #/laws | #/game --- */
const app = document.getElementById('app');
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
function parseHash() {
  const h = (location.hash || '#/home').replace(/^#\/?/, '');
  const [view, arg] = h.split('/');
  if (view === 'q' && arg) return { view: 'q', id: Number(arg) };
  if (['home', 'list', 'laws', 'game'].includes(view)) return { view };
  return { view: 'home' };
}
function render() {
  const r = parseHash();
  S.last.view = r.view; if (r.id) S.last.id = r.id; save();
  document.querySelectorAll('#tabs button').forEach(b => {
    const v = b.dataset.view;
    b.classList.toggle('on', v === r.view || (r.view === 'q' && v === 'list'));
  });
  if (r.view === 'q') renderQuestion(r.id);
  else if (r.view === 'list') renderList();
  else if (r.view === 'laws') renderLaws();
  else if (r.view === 'game') renderGame();
  else renderHome();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}
window.addEventListener('hashchange', render);
document.getElementById('tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  go('#/' + b.dataset.view);
});

/* ---- number colours: a given number keeps its colour everywhere ---- */
const PALETTE = ['--n1','--n2','--n3','--n4','--n5','--n6'];
const normNum = t => String(t).replace(',', '.');
function numMap(q) {
  const toks = [];
  (String(q.question).match(/\d+(?:[.,]\d+)?/g) || []).forEach(t => {
    const k = normNum(t);
    if (!toks.includes(k) && toks.length < 6) toks.push(k);
  });
  const m = {};
  toks.forEach((t, i) => { m[t] = PALETTE[i % PALETTE.length]; });
  return m;
}
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function paintNums(text, map) {
  const keys = Object.keys(map || {});
  const out = esc(String(text));
  if (!keys.length) return out;
  const re = new RegExp('(?<![\\d.,])(' + keys.sort((a, b) => b.length - a.length).map(escRe).join('|') + ')(?![\\d.,])', 'g');
  return out.replace(re, m => '<span class="inline-n" style="color:var(' + map[m] + ')">' + m + '</span>');
}
function stepAnswer(body) {
  const nums = String(body).match(/\d+(?:[.,]\d+)?/g) || [];
  return nums.length ? normNum(nums[nums.length - 1]) : null;
}
function maskLast(text, token) {
  if (!token) return { text, masked: false };
  const re = new RegExp('(?<![\\d.,])' + escRe(token) + '(?![\\d.,])', 'g');
  let last = -1, m;
  while ((m = re.exec(text)) !== null) last = m.index;
  if (last < 0) return { text, masked: false };
  return { text: text.slice(0, last) + '؟' + text.slice(last + token.length), masked: true };
}
/* ---- speech ---- */
let AR_VOICE = null, VOICES_READY = false;
function pickVoice() {
  const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  AR_VOICE = vs.find(v => /^ar/i.test(v.lang)) || null;
  VOICES_READY = true;
  return AR_VOICE;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = () => { pickVoice(); if (typeof paintQuestion === 'function' && CUR) paintQuestion(); };
}
function speakLines(lines, stepEl) {
  if (!window.speechSynthesis || !AR_VOICE) return;
  speechSynthesis.cancel();
  lines.forEach((ln, i) => {
    const u = new SpeechSynthesisUtterance(ln);
    u.voice = AR_VOICE; u.lang = AR_VOICE.lang; u.rate = 0.95;
    u.onstart = () => {
      stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking'));
      const el = stepEl.querySelector('[data-line="' + i + '"]');
      if (el) el.classList.add('speaking');
    };
    u.onend = () => { if (i === lines.length - 1) stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking')); };
    speechSynthesis.speak(u);
  });
}

function lineItems(line) {
  return mergeRuns(groupRuns(line)).map(r => ({ t: r.t, v: r.v.trim() })).filter(x => x.v);
}
/* board blocks: Arabic lines and formula blocks, in order, no script mixing */
function boardBlocks(body) {
  const out = [];
  String(body).split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
    let cur = '';
    const flush = () => {
      const t = cur.replace(/^[،,؛;:\s]+/, '').replace(/\s*[،,]\s*$/, '').trim();
      if (t) out.push({ k: 'ar', v: t });
      cur = '';
    };
    lineItems(line).forEach(r => {
      if (r.t === 'a') { cur += (cur ? ' ' : '') + r.v; return; }
      const isF = /=/.test(r.v) || (/[A-Za-z]/.test(r.v) && r.v.length > 4);
      if (isF) { flush(); out.push({ k: 'f', v: r.v.replace(/^[=:]\s*/, '') }); }
      else cur += (cur ? ' ' : '') + r.v;
    });
    flush();
  });
  return out.filter(b => b.v);
}
 'قيد التعلم' },
  { k: 'understood', label: 'تم فهمه' },
  { k: 'review',     label: 'يحتاج مراجعة' },
  { k: 'solved',     label: 'حُلّ بنفسي' }
];
const STATUS_LABEL = Object.fromEntries(STATUS.map(s => [s.k, s.label]));
const DIFF = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };

const DEFAULT_STATE = () => ({ v: 1, status: {}, step: {}, last: { view: 'home', id: null }, topic: 'all', diff: 'all', scroll: 0, best: 0, plays: 0 });

let S = load();
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_STATE();
    const p = JSON.parse(raw);
    const base = DEFAULT_STATE();
    return Object.assign(base, p, { status: p.status || {}, step: p.step || {}, last: Object.assign(base.last, p.last || {}) });
  } catch (e) { return DEFAULT_STATE(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('مش قادر أحفظ التقدم على المتصفح ده'); }
}
function st(id) { return S.status[id] || 'new'; }
function stepOf(id) { return Math.min(S.step[id] || 0, QUESTIONS[id - 1].steps.length - 1); }
function isDone(id) { const s = st(id); return s === 'understood' || s === 'solved'; }

function counts() {
  const c = { new: 0, learning: 0, understood: 0, review: 0, solved: 0 };
  QUESTIONS.forEach(q => { c[st(q.id)]++; });
  const done = c.understood + c.solved;
  return Object.assign(c, { done, total: QUESTIONS.length, pct: Math.round(done / QUESTIONS.length * 100) });
}

/* --- text helpers --- */
const esc = s => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
/* ---- rich text: Arabic runs as RTL paragraphs, formulas as their own LTR blocks ---- */
const MATHCH = /[0-9A-Za-z_^()\[\]{}<>|+\-*\/=.,:%]/;
function groupRuns(line) {
  const raw = []; let type = null, buf = '';
  for (let i = 0; i < line.length; i++) {
    let ch = line[i], t;
    if (/\s/.test(ch)) {
      let k = i, nx = '';
      while (k < line.length && /\s/.test(line[k])) k++;
      nx = line[k] || '';
      t = nx && MATHCH.test(nx) ? 'm' : 'a';
    } else t = MATHCH.test(ch) ? 'm' : 'a';
    if (t !== type && buf) { raw.push({ t: type, v: buf }); buf = ''; }
    type = t; buf += ch;
  }
  if (buf) raw.push({ t: type, v: buf });
  const merged = [];
  raw.forEach(r => {
    const last = merged[merged.length - 1];
    if (last && last.t === r.t) last.v += r.v; else merged.push({ t: r.t, v: r.v });
  });
  return merged;
}
const pureSymbols = t => !/[A-Za-z0-9=]/.test(t);
function mergeRuns(rs) {
  const out = [];
  rs.forEach(r => {
    const prev = out[out.length - 1];
    if (r.t === 'm' && pureSymbols(r.v) && prev && prev.t === 'a') { prev.v += r.v; return; }
    if (prev && prev.t === r.t) { prev.v += r.v; return; }
    out.push({ t: r.t, v: r.v });
  });
  return out;
}
function inlineNums(html) {
  return html.replace(/(\d+(?:[.,]\d+)?)/g, '<span class="inline-n">$1</span>');
}
function richLine(line) {
  let html = '', prevWasAr = false;
  mergeRuns(groupRuns(line)).forEach(r => {
    let t = r.v.trim();
    if (!t) return;
    if (r.t === 'a') {
      t = t.replace(/^[،,؛;]\s*/, '').replace(/\s*[،,]\s*$/, '');
      if (!t) return;
      html += '<p class="ar">' + inlineNums(esc(t)) + '</p>'; prevWasAr = true; return;
    }
    if (/[A-Za-z]/.test(t) || /=/.test(t)) {
      if (prevWasAr) t = t.replace(/^[=:]\s*/, '');
      if (!t) return;
      html += '<div class="fblock">' + esc(t) + '</div>';
    } else {
      html += '<span class="inline-n">' + esc(t) + '</span> ';
    }
    prevWasAr = false;
  });
  return html;
}
function rich(text) {
  return String(text).split('\n').map(l => l.trim()).filter(Boolean).map(richLine).join('');
}
function inlineText(text) { return inlineNums(esc(String(text))); }

const qById = id => QUESTIONS.find(q => q.id === Number(id));
const topicCounts = () => {
  const m = new Map();
  QUESTIONS.forEach(q => {
    if (!m.has(q.topic)) m.set(q.topic, { n: 0, done: 0, ids: [] });
    const t = m.get(q.topic); t.n++; t.ids.push(q.id); if (isDone(q.id)) t.done++;
  });
  return [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ar'));
};

let toastT;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
}

/* --- router: #/home | #/list | #/q/<id> | #/laws | #/game --- */
const app = document.getElementById('app');
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}
function parseHash() {
  const h = (location.hash || '#/home').replace(/^#\/?/, '');
  const [view, arg] = h.split('/');
  if (view === 'q' && arg) return { view: 'q', id: Number(arg) };
  if (['home', 'list', 'laws', 'game'].includes(view)) return { view };
  return { view: 'home' };
}
function render() {
  const r = parseHash();
  S.last.view = r.view; if (r.id) S.last.id = r.id; save();
  document.querySelectorAll('#tabs button').forEach(b => {
    const v = b.dataset.view;
    b.classList.toggle('on', v === r.view || (r.view === 'q' && v === 'list'));
  });
  if (r.view === 'q') renderQuestion(r.id);
  else if (r.view === 'list') renderList();
  else if (r.view === 'laws') renderLaws();
  else if (r.view === 'game') renderGame();
  else renderHome();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}
window.addEventListener('hashchange', render);
document.getElementById('tabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  go('#/' + b.dataset.view);
});

/* ---- number colours: a given number keeps its colour everywhere ---- */
const PALETTE = ['--n1','--n2','--n3','--n4','--n5','--n6'];
const normNum = t => String(t).replace(',', '.');
function numMap(q) {
  const toks = [];
  (String(q.question).match(/\d+(?:[.,]\d+)?/g) || []).forEach(t => {
    const k = normNum(t);
    if (!toks.includes(k) && toks.length < 6) toks.push(k);
  });
  const m = {};
  toks.forEach((t, i) => { m[t] = PALETTE[i % PALETTE.length]; });
  return m;
}
const escRe = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function paintNums(text, map) {
  const keys = Object.keys(map || {});
  const out = esc(String(text));
  if (!keys.length) return out;
  const re = new RegExp('(?<![\\d.,])(' + keys.sort((a, b) => b.length - a.length).map(escRe).join('|') + ')(?![\\d.,])', 'g');
  return out.replace(re, m => '<span class="inline-n" style="color:var(' + map[m] + ')">' + m + '</span>');
}
function stepAnswer(body) {
  const nums = String(body).match(/\d+(?:[.,]\d+)?/g) || [];
  return nums.length ? normNum(nums[nums.length - 1]) : null;
}
function maskLast(text, token) {
  if (!token) return { text, masked: false };
  const re = new RegExp('(?<![\\d.,])' + escRe(token) + '(?![\\d.,])', 'g');
  let last = -1, m;
  while ((m = re.exec(text)) !== null) last = m.index;
  if (last < 0) return { text, masked: false };
  return { text: text.slice(0, last) + '؟' + text.slice(last + token.length), masked: true };
}
/* ---- speech ---- */
let AR_VOICE = null, VOICES_READY = false;
function pickVoice() {
  const vs = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  AR_VOICE = vs.find(v => /^ar/i.test(v.lang)) || null;
  VOICES_READY = true;
  return AR_VOICE;
}
if (window.speechSynthesis) {
  pickVoice();
  speechSynthesis.onvoiceschanged = () => { pickVoice(); if (typeof paintQuestion === 'function' && CUR) paintQuestion(); };
}
function speakLines(lines, stepEl) {
  if (!window.speechSynthesis || !AR_VOICE) return;
  speechSynthesis.cancel();
  lines.forEach((ln, i) => {
    const u = new SpeechSynthesisUtterance(ln);
    u.voice = AR_VOICE; u.lang = AR_VOICE.lang; u.rate = 0.95;
    u.onstart = () => {
      stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking'));
      const el = stepEl.querySelector('[data-line="' + i + '"]');
      if (el) el.classList.add('speaking');
    };
    u.onend = () => { if (i === lines.length - 1) stepEl.querySelectorAll('[data-line]').forEach(e => e.classList.remove('speaking')); };
    speechSynthesis.speak(u);
  });
}

/* fix runs: Arabic-bearing runs are prose, brackets move to the Arabic side */
function fixRuns(rs) {
  const out = rs.map(r => ({ t: r.t, v: r.v.trim() })).filter(r => r.v);
  for (let i = 0; i < out.length; i++) {
    const r = out[i];
    if (r.t !== 'm') continue;
    const cnt = (v, c) => (v.match(new RegExp('\\' + c, 'g')) || []).length;
    while (cnt(r.v, '(') > cnt(r.v, ')') && /\($/.test(r.v)) {
      const nx = out[i + 1];
      if (!nx || nx.t !== 'a') break;
      r.v = r.v.replace(/\s*\($/, '').trim();
      nx.v = '(' + nx.v.trim();
    }
    while (cnt(r.v, ')') > cnt(r.v, '(') && /^\)/.test(r.v)) {
      const pv = out[i - 1];
      if (!pv || pv.t !== 'a') break;
      r.v = r.v.replace(/^\s*\)/, '').trim();
      pv.v = pv.v.trim() + ')';
    }
  }
  out.forEach(r => { if (/[\u0600-\u06FF]/.test(r.v)) r.t = 'a'; });
  return out.filter(r => r.v);
}
function lineItems(line) {
  return fixRuns(mergeRuns(groupRuns(line)).map(r => ({ t: r.t, v: r.v.trim() })));
}
/* Arabic paragraph: Latin and bracketed number lists isolated inline, never reordered */
function paintAr(text, map) {
  const s = String(text);
  const re = /(\([^()]*\)|[A-Za-z][A-Za-z0-9_.^]*|\d+(?:[.,]\d+)?)/g;
  let out = '', last = 0, m;
  while ((m = re.exec(s)) !== null) {
    const unit = m[0];
    if (/[\u0600-\u06FF]/.test(unit)) continue;
    if (m.index > last) out += paintNums(s.slice(last, m.index), map);
    const cls = /^\(.*\)$/.test(unit) ? 'lat lat-list' : 'lat';
    out += '<bdi class="' + cls + '" dir="ltr">' + paintNums(unit, map) + '</bdi>';
    last = m.index + unit.length;
  }
  out += paintNums(s.slice(last), map);
  return out;
}
/* board blocks: Arabic lines and formula blocks, in order, no script mixing */
function boardBlocks(body) {
  const out = [];
  String(body).split('\n').flatMap(l => String(l).split(/\s+\|\s+/)).map(l => l.trim()).filter(Boolean).forEach(line => {
    let cur = '';
    const flush = () => {
      const t = cur.replace(/^[،,؛;:\s]+/, '').replace(/\s*[،,]\s*$/, '').trim();
      if (t) out.push({ k: 'ar', v: t });
      cur = '';
    };
    lineItems(line).forEach(r => {
      if (r.t === 'a') { cur += (cur ? ' ' : '') + r.v; return; }
      const isF = /=/.test(r.v) || (/[A-Za-z]/.test(r.v) && r.v.length > 4);
      if (isF) { flush(); out.push({ k: 'f', v: r.v.replace(/^[=:]\s*/, '') }); }
      else cur += (cur ? ' ' : '') + r.v;
    });
    flush();
  });
  return out.filter(b => b.v);
}
