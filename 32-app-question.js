/* ---------- question + tutor board ---------- */
let CUR = null;
const UI = { hint: false, explain: -1, chal: {}, animated: '' };

const lawsFor = id => (window.LAWS || []).filter(l => (l.ids || []).includes(Number(id)));
const chKey = (id, i) => id + ':' + i;

function renderQuestion(id) {
  const q = qById(id);
  if (!q) { app.innerHTML =/* ---------- question + tutor board ---------- */
let CUR = null;
const UI = { hint: false, explain: -1, chal: {}, animated: '' };

const lawsFor = id => (window.LAWS || []).filter(l => (l.ids || []).includes(Number(id)));
const chKey = (id, i) => id + ':' + i;

function renderQuestion(id) {
  const q = qById(id);
  if (!q) { app.innerHTML = '<div class="empty">السؤال مش موجود.</div>'; return; }
  if (!CUR || CUR.id !== q.id) { UI.hint = false; UI.explain = -1; UI.chal = {}; UI.animated = ''; }
  CUR = q;
  app.innerHTML = '<div id="qwrap"></div>';
  paintQuestion();
}

function stepBoardHTML(q, s, i, idx) {
  const map = numMap(q);
  const ans = stepAnswer(s.body);
  const st = UI.chal[chKey(q.id, i)];
  const hidden = (st === 'ask' || st === 'wrong1');
  let blocks = boardBlocks(s.body);
  if (hidden && ans) {
    for (let k = blocks.length - 1; k >= 0; k--) {
      const m = maskLast(blocks[k].v, ans);
      if (m.masked) { blocks = blocks.slice(); blocks[k] = { k: blocks[k].k, v: m.text }; break; }
    }
  }
  const isLast = i === idx;
  const just = !hidden && UI.animated !== chKey(q.id, i) && isLast;
  if (just) UI.animated = chKey(q.id, i);
  const lines = hidden ? '<p class="bar chalwait">اكتب الناتج الأول، وبعدها الخطوة تظهر كاملة.</p>' : blocks.map((b, n) => b.k === 'ar'
    ? `<p class="bar" data-line="${n}" ${just ? 'style="animation-delay:' + (n * 90) + 'ms"' : ''}>${paintAr(b.v, map)}</p>`
    : `<div class="bf" data-line="${n}" ${just ? 'style="animation-delay:' + (n * 90) + 'ms"' : ''}>${paintNums(b.v, map)}</div>`).join('');

  const canSpeak = !!AR_VOICE;
  return `<div class="bstep ${isLast ? 'cur' : ''} ${just ? 'write' : ''}" data-step="${i}">
    <div class="bhead">
      <span class="bnum">${i + 1}</span>
      <span class="btitle">${esc(s.title.replace(/^الخطوة\s*\d+\s*[:：]\s*/, ''))}</span>
      ${s.fixed ? '<span class="fixbadge">تصحيح حسابي</span>' : ''}
      ${canSpeak ? `<button class="spk" title="اسمع الخطوة" onclick="speakStep(${i})">🔊</button>` : ''}
    </div>
    ${lines}
    ${hidden ? challengeHTML(q, i) : ''}
    ${st === 'wrong1' ? '<p class="chalmsg bad">غير دقيق — جرّب مرة أخرى.</p>' : ''}
    ${st === 'ok' && ans ? '<p class="chalmsg ok">صح</p>' : ''}
    ${st === 'revealed' ? '' : ''}
    ${UI.explain === i ? explainBlock(q, i) : ''}
    ${s.fixed ? `<div class="fixnote">${s.fixNote ? esc(s.fixNote) : 'الرقم اللي كان مقطوع أو غلط في المصدر اتصلح، والباقي زي ما هو.'}</div>` : ''}
  </div>`;
}

function pendingChal(q) {
  const i = stepOf(q.id), st = UI.chal[chKey(q.id, i)];
  return (st === 'ask' || st === 'wrong1') && !!stepAnswer(q.steps[i].body);
}

function challengeHTML(q, i) {
  return `<div class="challenge">
    <label>ما ناتج هذه الخطوة؟</label>
    <div class="chin">
      <input id="chin-${i}" inputmode="decimal" autocomplete="off" placeholder="اكتب الناتج">
      <button class="btn primary" onclick="submitStep(${i})">تحقق</button>
    </div>
  </div>`;
}

function paintQuestion() {
  const q = CUR, total = q.steps.length, idx = stepOf(q.id), all = idx >= total - 1;
  const laws = lawsFor(q.id), status = st(q.id), map = numMap(q);
  const board = q.steps.slice(0, idx + 1).map((s, i) => stepBoardHTML(q, s, i, idx)).join('');

  document.getElementById('qwrap').innerHTML = `
  <div class="qhead">
    <button class="btn ghost" onclick="go('#/list')">كل الأسئلة</button>
    <span class="n">السؤال ${q.id} من ${QUESTIONS.length}</span>
    <span class="badge">${esc(q.topic)}</span>
    <span class="badge ${q.difficulty}">${DIFF[q.difficulty] || q.difficulty}</span>
    <span class="badge st-${status}">${STATUS_LABEL[status]}</span>
  </div>
  <div class="qtext">${paintAr(q.question, map)}
    <span class="src">المصدر: <span dir="ltr" style="unicode-bidi:isolate">${esc(q.source)}</span></span>
  </div>
  ${q.options && q.options.length ? `<ul class="options">${q.options.map(o => `<li>${paintAr(o, map)}</li>`).join('')}</ul>` : ''}

  ${laws.length ? `<div class="lawpin">
      <h4>القانون المستخدم</h4>
      <div class="nm">${esc(laws[0].name)}</div>
      ${boardBlocks(laws[0].formula).map(b => b.k === 'ar'
        ? `<p class="bar lawar">${paintAr(b.v, map)}</p>`
        : `<div class="bf">${paintNums(b.v, map)}</div>`).join('')}
      <details><summary>معنى الرموز${laws.length > 1 ? ' · و' + (laws.length - 1) + ' قانون تاني للسؤال' : ''}</summary>
        <ul>${laws.map(l => `<li><b>${esc(l.name)}</b>${l === laws[0] ? '' : `<div class="bf" style="margin:6px 0">${esc(l.formula)}</div>`}
          <ul>${l.symbols.map(([k, v]) => `<li><bdi dir="ltr">${esc(k)}</bdi> = ${esc(v)}</li>`).join('')}</ul></li>`).join('')}</ul>
      </details>
    </div>` : ''}

  <div class="board-wrap">
    <div class="board">
      ${board}
      ${!all && !pendingChal(q) ? '<div class="boardnext">اضغط «الخطوة التالية» يكتب لك الخطوة الجاية</div>' : ''}
    </div>
  </div>

  <div class="stepcount">
    <span>الخطوة ${idx + 1} من ${total}</span>
    <span class="dots">${q.steps.map((_, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</span>
  </div>
  ${UI.hint ? hintBlock(q, idx) : ''}
  ${all ? answerBlock(q, status) : ''}
  <div class="controls">
    <button class="btn" onclick="toggleHint()">تلميح</button>
    <button class="btn" onclick="explainStep()">شرح الخطوة</button>
    <button class="btn" onclick="showSolution()" ${all ? 'disabled' : ''}>أرني الحل</button>
    <button class="btn ${all ? '' : 'primary'}" onclick="nextStep()" ${all ? 'disabled' : ''}>الخطوة التالية</button>
    <button class="btn ${all ? 'primary' : ''}" onclick="nextQuestion()">السؤال التالي</button>
  </div>`;
  const inp = document.querySelector('.challenge input');
  if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') submitStep(Number(inp.id.split('-')[1])); });
}

function submitStep(i) {
  const q = CUR, inp = document.getElementById('chin-' + i);
  if (!inp) return;
  const ans = stepAnswer(q.steps[i].body);
  const given = parseFloat(String(inp.value).replace(',', '.').replace(/[^\d.\-]/g, ''));
  const key = chKey(q.id, i);
  if (!isFinite(given)) { inp.focus(); return; }
  if (Math.abs(given - parseFloat(ans)) < 1e-9) { UI.chal[key] = 'ok'; paintQuestion(); }
  else if (UI.chal[key] === 'ask') { UI.chal[key] = 'wrong1'; paintQuestion(); }
  else { UI.chal[key] = 'revealed'; paintQuestion(); }
}

function speakStep(i) {
  const q = CUR, el = document.querySelector('.bstep[data-step="' + i + '"]');
  if (!el) return;
  const lines = [...el.querySelectorAll('[data-line]')].map(e => e.textContent.trim()).filter(Boolean);
  speakLines(lines, el);
}

function hintBlock(q, idx) {
  const law = lawsFor(q.id)[0], step = q.steps[idx];
  return `<div class="hint"><h6>تلميح</h6>
    <p class="ar">المسألة ${q.steps.length} خطوات وإنت عند «${esc(step.title)}».</p>
    ${law ? `<p class="ar">القانون اللي محتاجه اسمه «${esc(law.name)}» — موجود فوق السؤال.</p>` : ''}
    <p class="ar">حدد المعطيات والمطلوب الأول قبل ما تبص على الحل. مفيش إجابة هنا.</p>
  </div>`;
}

function explainBlock(q, i) {
  const s = q.steps[i], map = numMap(q);
  const lines = s.body.split('\n').map(x => x.trim()).filter(Boolean);
  const lab = l => /قانون|قاعدة|القاعدة|تعريف/.test(l) ? 'القانون' : (/تعويض|التعويض/.test(l) ? 'التعويض بالأرقام' : (/ناتج|نتيجة|النتيجة|قرار|approx/.test(l) ? 'الناتج' : 'الشرح'));
  return `<div class="explain">
    <h6>شرح الخطوة ${i + 1} بشكل أبسط</h6>
    ${lines.map(l => `<p class="ar"><b>${lab(l)}:</b></p>` + boardBlocks(l).map(b => b.k === 'ar'
      ? `<p class="ar">${paintAr(b.v, map)}</p>` : `<div class="bf">${paintNums(b.v, map)}</div>`).join('')).join('')}
    <p class="ar" style="font-size:12px;color:var(--muted)">ده نفس كلام الخطوة من الملف، مفكوك سطر سطر — مفيش رقم أو قانون اتغير.</p>
  </div>`;
}

function answerBlock(q, status) {
  return `<div class="answer-card">
      <b>الإجابة النهائية</b>
      <div class="val">${paintAr(q.answer, numMap(q))}</div>
    </div>
    <div class="status-row">
      <div class="lab">قيّم نفسك في السؤال ده:</div>
      <div class="status-btns">
        ${STATUS.map(s => `<button class="${status === s.k ? 'on' : ''}" onclick="setStatus('${s.k}')">${s.label}</button>`).join('')}
      </div>
    </div>`;
}

function toggleHint() { UI.hint = !UI.hint; paintQuestion(); }
function explainStep() { const i = stepOf(CUR.id); UI.explain = (UI.explain === i ? -1 : i); paintQuestion(); }
function nextStep() {
  const q = CUR, idx = stepOf(q.id);
  if (idx >= q.steps.length - 1) return;
  S.step[q.id] = idx + 1;
  if (st(q.id) === 'new') S.status[q.id] = 'learning';
  const key = chKey(q.id, idx + 1);
  if (!UI.chal[key] && stepAnswer(q.steps[idx + 1].body)) UI.chal[key] = 'ask';
  UI.explain = -1; save(); paintQuestion();
  scrollBoard();
}
function showSolution() {
  const q = CUR, idx = stepOf(q.id);
  if (idx >= q.steps.length - 1) { toast('إنت خلصت كل خطوات السؤال ده'); return; }
  S.step[q.id] = idx + 1;
  if (st(q.id) === 'new') S.status[q.id] = 'learning';
  UI.chal[chKey(q.id, idx + 1)] = 'revealed';
  UI.explain = -1; save(); paintQuestion(); scrollBoard();
}
function scrollBoard() {
  const b = document.querySelector('.bstep.cur');
  if (b) b.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function setStatus(k) {
  S.status[CUR.id] = k;
  if (k === 'new') S.step[CUR.id] = 0;
  save(); paintQuestion(); toast('اتسجل: ' + STATUS_LABEL[k]);
}
function nextQuestion() {
  const next = QUESTIONS.find(q => q.id === CUR.id + 1);
  if (!next) { toast('ده آخر سؤال في البنك'); go('#/list'); return; }
  go('#/q/' + next.id);
}
 '<div class="empty">السؤال مش موجود.</div>'; return; }
  if (!CUR || CUR.id !== q.id) { UI.hint = false; UI.explain = -1; UI.chal = {}; UI.animated = ''; }
  CUR = q;
  app.innerHTML = '<div id="qwrap"></div>';
  paintQuestion();
}

function stepBoardHTML(q, s, i, idx) {
  const map = numMap(q);
  const ans = stepAnswer(s.body);
  const st = UI.chal[chKey(q.id, i)];
  const hidden = (st === 'ask' || st === 'wrong1');
  let blocks = boardBlocks(s.body);
  if (hidden && ans) {
    for (let k = blocks.length - 1; k >= 0; k--) {
      const m = maskLast(blocks[k].v, ans);
      if (m.masked) { blocks = blocks.slice(); blocks[k] = { k: blocks[k].k, v: m.text }; break; }
    }
  }
  const isLast = i === idx;
  const just = !hidden && UI.animated !== chKey(q.id, i) && isLast;
  if (just) UI.animated = chKey(q.id, i);
  const lines = hidden ? '<p class="bar chalwait">اكتب الناتج الأول، وبعدها الخطوة تظهر كاملة.</p>' : blocks.map((b, n) => b.k === 'ar'
    ? `<p class="bar" data-line="${n}" ${just ? 'style="animation-delay:' + (n * 90) + 'ms"' : ''}>${paintAr(b.v, map)}</p>`
    : `<div class="bf" data-line="${n}" ${just ? 'style="animation-delay:' + (n * 90) + 'ms"' : ''}>${paintNums(b.v, map)}</div>`).join('');

  const canSpeak = !!AR_VOICE;
  return `<div class="bstep ${isLast ? 'cur' : ''} ${just ? 'write' : ''}" data-step="${i}">
    <div class="bhead">
      <span class="bnum">${i + 1}</span>
      <span class="btitle">${esc(s.title.replace(/^الخطوة\s*\d+\s*[:：]\s*/, ''))}</span>
      ${s.fixed ? '<span class="fixbadge">تصحيح حسابي</span>' : ''}
      ${canSpeak ? `<button class="spk" title="اسمع الخطوة" onclick="speakStep(${i})">🔊</button>` : ''}
    </div>
    ${lines}
    ${hidden ? challengeHTML(q, i) : ''}
    ${st === 'wrong1' ? '<p class="chalmsg bad">غير دقيق — جرّب مرة أخرى.</p>' : ''}
    ${st === 'ok' && ans ? '<p class="chalmsg ok">صح</p>' : ''}
    ${st === 'revealed' ? '' : ''}
    ${UI.explain === i ? explainBlock(q, i) : ''}
    ${s.fixed ? `<div class="fixnote">${s.fixNote ? esc(s.fixNote) : 'الرقم اللي كان مقطوع أو غلط في المصدر اتصلح، والباقي زي ما هو.'}</div>` : ''}
  </div>`;
}

function pendingChal(q) {
  const i = stepOf(q.id), st = UI.chal[chKey(q.id, i)];
  return (st === 'ask' || st === 'wrong1') && !!stepAnswer(q.steps[i].body);
}

function challengeHTML(q, i) {
  return `<div class="challenge">
    <label>ما ناتج هذه الخطوة؟</label>
    <div class="chin">
      <input id="chin-${i}" inputmode="decimal" autocomplete="off" placeholder="اكتب الناتج">
      <button class="btn primary" onclick="submitStep(${i})">تحقق</button>
    </div>
  </div>`;
}

function paintQuestion() {
  const q = CUR, total = q.steps.length, idx = stepOf(q.id), all = idx >= total - 1;
  const laws = lawsFor(q.id), status = st(q.id), map = numMap(q);
  const board = q.steps.slice(0, idx + 1).map((s, i) => stepBoardHTML(q, s, i, idx)).join('');

  document.getElementById('qwrap').innerHTML = `
  <div class="qhead">
    <button class="btn ghost" onclick="go('#/list')">كل الأسئلة</button>
    <span class="n">السؤال ${q.id} من ${QUESTIONS.length}</span>
    <span class="badge">${esc(q.topic)}</span>
    <span class="badge ${q.difficulty}">${DIFF[q.difficulty] || q.difficulty}</span>
    <span class="badge st-${status}">${STATUS_LABEL[status]}</span>
  </div>
  <div class="qtext">${paintAr(q.question, map)}
    <span class="src">المصدر: <span dir="ltr" style="unicode-bidi:isolate">${esc(q.source)}</span></span>
  </div>
  ${q.options && q.options.length ? `<ul class="options">${q.options.map(o => `<li>${paintAr(o, map)}</li>`).join('')}</ul>` : ''}

  ${laws.length ? `<div class="lawpin">
      <h4>القانون المستخدم</h4>
      <div class="nm">${esc(laws[0].name)}</div>
      ${boardBlocks(laws[0].formula).map(b => b.k === 'ar'
        ? `<p class="bar lawar">${paintAr(b.v, map)}</p>`
        : `<div class="bf">${paintNums(b.v, map)}</div>`).join('')}
      <details><summary>معنى الرموز${laws.length > 1 ? ' · و' + (laws.length - 1) + ' قانون تاني للسؤال' : ''}</summary>
        <ul>${laws.map(l => `<li><b>${esc(l.name)}</b>${l === laws[0] ? '' : `<div class="bf" style="margin:6px 0">${esc(l.formula)}</div>`}
          <ul>${l.symbols.map(([k, v]) => `<li><bdi dir="ltr">${esc(k)}</bdi> = ${esc(v)}</li>`).join('')}</ul></li>`).join('')}</ul>
      </details>
    </div>` : ''}

  <div class="board-wrap">
    <div class="board">
      ${board}
      ${!all && !pendingChal(q) ? '<div class="boardnext">اضغط «الخطوة التالية» يكتب لك الخطوة الجاية</div>' : ''}
    </div>
  </div>

  <div class="stepcount">
    <span>الخطوة ${idx + 1} من ${total}</span>
    <span class="dots">${q.steps.map((_, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</span>
  </div>
  ${UI.hint ? hintBlock(q, idx) : ''}
  ${all ? answerBlock(q, status) : ''}
  <div class="controls">
    <button class="btn" onclick="toggleHint()">تلميح</button>
    <button class="btn" onclick="explainStep()">شرح الخطوة</button>
    <button class="btn" onclick="showSolution()" ${all ? 'disabled' : ''}>أرني الحل</button>
    <button class="btn ${all ? '' : 'primary'}" onclick="nextStep()" ${all ? 'disabled' : ''}>الخطوة التالية</button>
    <button class="btn ${all ? 'primary' : ''}" onclick="nextQuestion()">السؤال التالي</button>
  </div>`;
  const inp = document.querySelector('.challenge input');
  if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') submitStep(Number(inp.id.split('-')[1])); });
}

function submitStep(i) {
  const q = CUR, inp = document.getElementById('chin-' + i);
  if (!inp) return;
  const ans = stepAnswer(q.steps[i].body);
  const given = parseFloat(String(inp.value).replace(',', '.').replace(/[^\d.\-]/g, ''));
  const key = chKey(q.id, i);
  if (!isFinite(given)) { inp.focus(); return; }
  if (Math.abs(given - parseFloat(ans)) < 1e-9) { UI.chal[key] = 'ok'; paintQuestion(); }
  else if (UI.chal[key] === 'ask') { UI.chal[key] = 'wrong1'; paintQuestion(); }
  else { UI.chal[key] = 'revealed'; paintQuestion(); }
}

function speakStep(i) {
  const q = CUR, el = document.querySelector('.bstep[data-step="' + i + '"]');
  if (!el) return;
  const lines = [...el.querySelectorAll('[data-line]')].map(e => e.textContent.trim()).filter(Boolean);
  speakLines(lines, el);
}

function hintBlock(q, idx) {
  const law = lawsFor(q.id)[0], step = q.steps[idx];
  return `<div class="hint"><h6>تلميح</h6>
    <p class="ar">المسألة ${q.steps.length} خطوات وإنت عند «${esc(step.title)}».</p>
    ${law ? `<p class="ar">القانون اللي محتاجه اسمه «${esc(law.name)}» — موجود فوق السؤال.</p>` : ''}
    <p class="ar">حدد المعطيات والمطلوب الأول قبل ما تبص على الحل. مفيش إجابة هنا.</p>
  </div>`;
}

function explainBlock(q, i) {
  const s = q.steps[i], map = numMap(q);
  const lines = s.body.split('\n').map(x => x.trim()).filter(Boolean);
  const lab = l => /قانون|قاعدة|القاعدة|تعريف/.test(l) ? 'القانون' : (/تعويض|التعويض/.test(l) ? 'التعويض بالأرقام' : (/ناتج|نتيجة|النتيجة|قرار|approx/.test(l) ? 'الناتج' : 'الشرح'));
  return `<div class="explain">
    <h6>شرح الخطوة ${i + 1} بشكل أبسط</h6>
    ${lines.map(l => `<p class="ar"><b>${lab(l)}:</b></p>` + boardBlocks(l).map(b => b.k === 'ar'
      ? `<p class="ar">${paintAr(b.v, map)}</p>` : `<div class="bf">${paintNums(b.v, map)}</div>`).join('')).join('')}
    <p class="ar" style="font-size:12px;color:var(--muted)">ده نفس كلام الخطوة من الملف، مفكوك سطر سطر — مفيش رقم أو قانون اتغير.</p>
  </div>`;
}

function answerBlock(q, status) {
  return `<div class="answer-card">
      <b>الإجابة النهائية</b>
      <div class="val">${paintAr(q.answer, numMap(q))}</div>
    </div>
    <div class="status-row">
      <div class="lab">قيّم نفسك في السؤال ده:</div>
      <div class="status-btns">
        ${STATUS.map(s => `<button class="${status === s.k ? 'on' : ''}" onclick="setStatus('${s.k}')">${s.label}</button>`).join('')}
      </div>
    </div>`;
}

function toggleHint() { UI.hint = !UI.hint; paintQuestion(); }
function explainStep() { const i = stepOf(CUR.id); UI.explain = (UI.explain === i ? -1 : i); paintQuestion(); }
function nextStep() {
  const q = CUR, idx = stepOf(q.id);
  if (idx >= q.steps.length - 1) return;
  S.step[q.id] = idx + 1;
  if (st(q.id) === 'new') S.status[q.id] = 'learning';
  const key = chKey(q.id, idx + 1);
  if (!UI.chal[key] && stepAnswer(q.steps[idx + 1].body)) UI.chal[key] = 'ask';
  UI.explain = -1; save(); paintQuestion();
  scrollBoard();
}
function showSolution() {
  const q = CUR, idx = stepOf(q.id);
  if (idx >= q.steps.length - 1) { toast('إنت خلصت كل خطوات السؤال ده'); return; }
  S.step[q.id] = idx + 1;
  if (st(q.id) === 'new') S.status[q.id] = 'learning';
  UI.chal[chKey(q.id, idx + 1)] = 'revealed';
  UI.explain = -1; save(); paintQuestion(); scrollBoard();
}
function scrollBoard() {
  const b = document.querySelector('.bstep.cur');
  if (b) b.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function setStatus(k) {
  S.status[CUR.id] = k;
  if (k === 'new') S.step[CUR.id] = 0;
  save(); paintQuestion(); toast('اتسجل: ' + STATUS_LABEL[k]);
}
function nextQuestion() {
  const next = QUESTIONS.find(q => q.id === CUR.id + 1);
  if (!next) { toast('ده آخر سؤال في البنك'); go('#/list'); return; }
  go('#/q/' + next.id);
}
