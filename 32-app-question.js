/* ---------- question + tutor board ---------- */
let CUR = null;
const UI = { hint: false, explain: -1, chal: {}, animated: '', mode: 'board', build: {}, tutor: { text: '', notice: '', busy: false, draft: '', src: '' } };

const lawsFor = id => (window.LAWS || []).filter(l => (l.ids || []).includes(Number(id)));
const chKey = (id, i) => id + ':' + i;

function renderQuestion(id) {
  const q = qById(id);
  if (!q) { app.innerHTML = '<div class="empty">السؤال مش موجود.</div>'; return; }
  if (!CUR || CUR.id !== q.id) { UI.hint = false; UI.explain = -1; UI.chal = {}; UI.animated = ''; UI.tutor = { text: '', notice: '', busy: false, draft: '', src: '' }; }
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
  touchReach(q.id, idx);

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

  <div class="modetabs">
    <button class="${UI.mode === 'build' ? 'on' : ''}" onclick="setMode('build')">ابنِ الحل</button>
    <button class="${UI.mode === 'board' ? 'on' : ''}" onclick="setMode('board')">اللوح كامل</button>
  </div>

  ${UI.mode === 'build' ? buildHTML(q, idx) : `<div class="board-wrap">
    <div class="board">
      ${board}
      ${!all && !pendingChal(q) ? '<div class="boardnext">اضغط «الخطوة التالية» يكتب لك الخطوة الجاية</div>' : ''}
    </div>
  </div>`}

  ${tutorHTML()}
  ${UI.mode === 'build' ? `<div class="qnav">
      <button class="btn" onclick="prevQuestion()">السؤال السابق</button>
      <button class="btn" onclick="nextQuestion()">السؤال التالي</button>
    </div>` : ''}
  ${UI.mode === 'build' ? missPanel(q) : ''}

  <div class="stepcount" ${UI.mode === 'build' ? 'style="display:none"' : ''}>
    <span>الخطوة ${idx + 1} من ${total}</span>
    <span class="dots">${q.steps.map((_, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</span>
  </div>
  ${UI.hint ? hintBlock(q, idx) : ''}
  ${answerVisible(q, idx, all) ? answerBlock(q, status) : ''}
  <div class="controls" ${UI.mode === 'build' ? 'style="display:none"' : ''}>
    <button class="btn" onclick="toggleHint()">تلميح</button>
    <button class="btn" onclick="explainStep()">شرح الخطوة</button>
    <button class="btn" onclick="showSolution()" ${all ? 'disabled' : ''}>أرني الحل</button>
    <button class="btn ${all ? '' : 'primary'}" onclick="nextStep()" ${all ? 'disabled' : ''}>الخطوة التالية</button>
    <button class="btn ${all ? 'primary' : ''}" onclick="nextQuestion()">السؤال التالي</button>
  </div>`;
  const ti = document.getElementById('tmsg');
  if (ti) ti.addEventListener('keydown', e => { if (e.key === 'Enter') { UI.tutor.draft = ti.value; tutorSend(); } else { UI.tutor.draft = ti.value; } });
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

function tutorHTML() {
  const T = UI.tutor;
  const body = T.busy
    ? '<p class="tbusy">المدرس بيكتب…</p>'
    : (T.text ? `<div class="treply">${paintAr(T.text, {})}</div>` : '<p class="tempty">اسألني في أي خطوة، أو اضغط «تلميح» لو محتاج تبدأ.</p>');
  return `<div class="tutor">
    <div class="thead"><b>المدرس</b>${T.src === 'offline' ? '<span class="tsrc">شرح من الملف</span>' : ''}</div>
    ${body}
    ${T.notice ? `<p class="tnotice">${esc(T.notice)}</p>` : ''}
    <div class="trow">
      <input id="tmsg" autocomplete="off" placeholder="اكتب سؤالك للمدرس…" value="${esc(T.draft)}">
      <button class="btn primary" onclick="tutorSend()">اسأل</button>
    </div>
  </div>`;
}

async function tutorAsk(level, message) {
  const T = UI.tutor;
  markHelped(CUR.id);
  T.busy = true; T.notice = '';
  if (!T.text) T.text = '';
  paintQuestion();
  const res = await askTutor({ question: CUR, stageIndex: stepOf(CUR.id), stageKey: 'step' + (stepOf(CUR.id) + 1), level: level, message: message || '' });
  T.busy = false;
  T.text = tutorText(res);
  T.notice = res.notice || '';
  T.src = res.source;
  paintQuestion();
}

function tutorSend() {
  const inp = document.getElementById('tmsg');
  const v = inp ? inp.value.trim() : '';
  if (!v) { if (inp) inp.focus(); return; }
  UI.tutor.draft = '';
  tutorAsk('explain', v);
}

function toggleHint() { tutorAsk('hint'); }
function explainStep() { tutorAsk('explain'); }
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
function prevQuestion() {
  const prev = QUESTIONS.find(q => q.id === CUR.id - 1);
  if (!prev) { toast('ده أول سؤال في البنك'); go('#/list'); return; }
  go('#/q/' + prev.id);
}

function nextQuestion() {
  const next = QUESTIONS.find(q => q.id === CUR.id + 1);
  if (!next) { toast('ده آخر سؤال في البنك'); go('#/list'); return; }
  go('#/q/' + next.id);
}


/* ================= build your solution ================= */
function buildKey(id, i) { return id + ':' + i; }

/* the final answer stays hidden in build mode until the last stage is done */
function answerVisible(q, idx, all) {
  if (UI.mode !== 'build') return all;
  if (idx < q.steps.length - 1) return false;
  const s = UI.build[buildKey(q.id, idx)];
  return s === 'ok' || s === 'revealed' || s === 'shown';
}

function setMode(m) {
  UI.mode = m;
  if (m === 'build' && CUR) {
    const k = buildKey(CUR.id, stepOf(CUR.id));
    const s0 = deriveStages(CUR)[stepOf(CUR.id)];
    if (!UI.build[k] && ((s0.value && (s0.kind === 'substitute' || s0.kind === 'result')) || s0.kind === 'law' || s0.check)) UI.build[k] = 'ask';
  }
  paintQuestion();
}

function stageBodyHTML(st, map) {
  return boardBlocks(st.body).map(b => b.k === 'ar'
    ? `<p class="bar">${paintAr(b.v, map)}</p>`
    : `<div class="bf">${paintNums(b.v, map)}</div>`).join('');
}

function buildHTML(q, idx) {
  const stages = deriveStages(q), st = stages[idx], map = numMap(q);
  const needsAnswer = (!!st.value && (st.kind === 'substitute' || st.kind === 'result')) || st.kind === 'law' || !!st.check;
  const key = buildKey(q.id, idx), state = UI.build[key] || (needsAnswer ? 'ask' : 'shown');
  const kindLabel = (STAGE_KINDS[st.kind] || STAGE_KINDS.explain).label;
  const revealed = state === 'ok' || state === 'shown' || state === 'revealed';
  /* one row: the step strip is both the progress and the jump control */
  const reached = Math.max(S.reach[q.id] || 0, idx);
  const dots = stages.map((_, i) => {
    const k = buildKey(q.id, i), bs = UI.build[k];
    const cls = [i === idx ? 'cur' : '', i < idx ? 'done' : '', bs === 'ok' ? 'ok' : '', i > reached ? 'lock' : ''].filter(Boolean).join(' ');
    return `<button class="sd ${cls}" ${i > reached ? 'disabled' : ''} onclick="buildJump(${i})">${i + 1}</button>`;
  }).join('');

  let ask = '';
  if (st.check && !revealed) {
    ask = `<div class="scard">
      <div class="sq">${esc(st.check.label)}</div>
      ${st.check.options.map((o, i) => `<button class="schoice" onclick="buildPick(${idx}, ${i})">${esc(o)}</button>`).join('')}
      ${state === 'wrong1' ? '<p class="chalmsg bad">غير دقيق — جرّب مرة أخرى.</p>' : ''}
    </div>`;
  } else if (st.kind === 'law' && !revealed) {
    const choices = lawChoices(q, idx);
    ask = `<div class="scard">
      <div class="sq">اختار القانون اللي هنستخدمه في الخطوة دي:</div>
      ${choices.map((l, i) => `<button class="schoice" onclick="buildLaw(${idx}, ${i})">${esc(l.name)}</button>`).join('')}
    </div>`;
  } else if (st.value && !revealed) {
    ask = `<div class="scard">
      <div class="sq">${esc(st.askLabel || STAGE_KINDS[st.kind].hint)}</div>
      ${st.askFormula ? `<div class="sformula">${paintNums(st.askFormula, numMap(q))}</div>` : ''}
      <div class="chin">
        <input id="bin-${idx}" inputmode="decimal" autocomplete="off" placeholder="اكتب الناتج">
        <button class="btn primary" onclick="buildCheck(${idx})">تحقق</button>
      </div>
      ${state === 'wrong1' ? '<p class="chalmsg bad">غير دقيق — جرّب مرة أخرى.</p>' : ''}
    </div>`;
  }

  const body = revealed ? `<div class="sbody">${stageBodyHTML(st, map)}</div>` : '';
  const okLine = state === 'ok' ? '<p class="chalmsg ok">صح</p>' : '';
  const next = revealed
    ? `<div class="srow">
         ${idx < stages.length - 1 ? `<button class="btn primary" onclick="buildNext()">الخطوة التالية</button>` : '<span class="sdone">خلصت خطوات السؤال</span>'}
         ${idx > 0 ? '<button class="btn" onclick="buildPrev()">الخطوة السابقة</button>' : ''}
       </div>`
    : `<div class="srow">
         <button class="btn" onclick="buildShow(${idx})">وريني الخطوة</button>
         ${idx > 0 ? '<button class="btn" onclick="buildPrev()">الخطوة السابقة</button>' : ''}
       </div>`;

  return `<div class="stage">
    <div class="shead2">
      <span class="skind">${esc(st.action || kindLabel)}</span>
      ${st.showTitle ? `<span class="stitle">${esc(st.title)}</span>` : ''}
      <span class="scount">الخطوة ${idx + 1} من ${stages.length}</span>
    </div>
    <div class="sdots">${dots}</div>
    ${ask}${okLine}${body}${next}
  </div>`;
}

function buildCheck(i) {
  const q = CUR, st = deriveStages(q)[i], inp = document.getElementById('bin-' + i);
  if (!inp) return;
  const given = parseFloat(String(inp.value).replace(',', '.').replace(/[^\d.\-]/g, ''));
  if (!isFinite(given)) { inp.focus(); return; }
  const key = buildKey(q.id, i);
  if (Math.abs(given - parseFloat(st.value)) < 1e-9) {
    UI.build[key] = 'ok';
    addXp(UI.build[key + ':helped'] || S.tries[key] ? 4 : 10);
    touchStreak(); checkBadges();
  } else {
    logMiss(q.id, i, inp.value.trim(), st.value);
    if (UI.build[key] === 'ask') { UI.build[key] = 'wrong1'; S.tries[key] = (S.tries[key] || 0) + 1; }
    else { UI.build[key] = 'revealed'; }
  }
  save(); paintQuestion();
}

function buildLaw(i, choice) {
  const q = CUR, right = lawFor(q, i), picked = lawChoices(q, i)[choice];
  const key = buildKey(q.id, i);
  if (picked && right && picked.name === right.name) {
    UI.build[key] = 'ok';
    addXp(S.tries[key] ? 4 : 10); touchStreak(); checkBadges();
  } else {
    logMiss(q.id, i, picked ? picked.name : '', right ? right.name : '');
    if (UI.build[key] === 'ask') { UI.build[key] = 'wrong1'; S.tries[key] = (S.tries[key] || 0) + 1; }
    else UI.build[key] = 'revealed';
  }
  save(); paintQuestion();
}

function buildPick(i, choice) {
  const q = CUR, st = deriveStages(q)[i], key = buildKey(q.id, i);
  if (!st.check) return;
  if (choice === st.check.correct) {
    UI.build[key] = 'ok';
    addXp(S.tries[key] ? 4 : 10); touchStreak(); checkBadges();
  } else {
    logMiss(q.id, i, st.check.options[choice] || '', st.check.options[st.check.correct] || '');
    if (UI.build[key] === 'ask') { UI.build[key] = 'wrong1'; S.tries[key] = (S.tries[key] || 0) + 1; }
    else UI.build[key] = 'revealed';
  }
  save(); paintQuestion();
}

function buildShow(i) { UI.build[buildKey(CUR.id, i)] = 'revealed'; paintQuestion(); }
function buildJump(i) {
  const q = CUR;
  if (i > (S.reach[q.id] || 0)) return;
  S.step[q.id] = i; save(); paintQuestion();
}
function touchReach(id, idx) {
  if ((S.reach[id] || 0) < idx) { S.reach[id] = idx; save(); }
}
/* a wrong try is remembered; the correct answer only appears once the step is revealed */
function logMiss(id, i, got, right) {
  const m = S.miss[id] || (S.miss[id] = {});
  const e = m[i] || (m[i] = { got: '', right: '', n: 0 });
  e.got = String(got); e.right = String(right); e.n = (e.n || 0) + 1;
}
function missPanel(q) {
  const m = S.miss[q.id] || {};
  const keys = Object.keys(m);
  if (!keys.length) return '';
  const stages = deriveStages(q);
  const rows = keys.map(Number).sort((a, b) => a - b).map(i => {
    const e = m[i], bs = UI.build[buildKey(q.id, i)];
    const kd = STAGE_KINDS[(stages[i] || {}).kind] || STAGE_KINDS.explain;
    const label = (stages[i] && (stages[i].action || kd.label)) || ('الخطوة ' + (i + 1));
    const right = bs === 'revealed'
      ? `<div class="mr">الصح: ${esc(String(e.right))}</div>`
      : bs === 'ok'
        ? `<div class="mr ok">جبتها في المحاولة ${e.n + 1}</div>`
        : '<div class="mr wait">جرّب تاني — الصح يظهر بعد المحاولة التانية</div>';
    return `<div class="missrow">
      <div class="mt">${esc(label)}</div>
      <div class="mg">اخترت: ${esc(String(e.got))}</div>
      ${right}
      <button class="btn" onclick="buildJump(${i})">راجع الخطوة</button>
    </div>`;
  }).join('');
  return `<details class="card miss"><summary>أين أخطأت؟ (${keys.length})</summary>${rows}</details>`;
}
function buildPrev() { if (stepOf(CUR.id) > 0) { S.step[CUR.id] = stepOf(CUR.id) - 1; save(); paintQuestion(); } }
function buildNext() {
  const q = CUR, i = stepOf(q.id);
  if (i >= q.steps.length - 1) {
    if (!S.finished || !S.finished[q.id]) {
      S.finished = S.finished || {}; S.finished[q.id] = 1;
      const helped = (S.helped[q.id] || 0) > 0;
      addXp(helped ? 2 : 7);
      if (!helped) S.noHelpDone = (S.noHelpDone || 0) + 1;
      checkBadges();
    }
    return;
  }
  S.step[q.id] = i + 1;
  if (st(q.id) === 'new') S.status[q.id] = 'learning';
  const nk = buildKey(q.id, i + 1);
  const s1 = deriveStages(q)[i + 1];
  if (!UI.build[nk] && ((s1.value && (s1.kind === 'substitute' || s1.kind === 'result')) || s1.kind === 'law' || s1.check)) UI.build[nk] = 'ask';
  save(); paintQuestion();
}
