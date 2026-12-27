/* ---------- home ---------- */
function ringSvg(pct) {
  const r = 54, c = 2 * Math.PI * r, off = c * (1 - pct / 100);
  return `<div class="ring"><svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
    <circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--line)" stroke-width="9"></circle>
    <circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--accent)" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"></circle>
  </svg><div class="num"><b>${pct}%</b><span>خلصت</span></div></div>`;
}
function renderHome() {
  const c = counts();
  const topics = topicCounts();
  const lastQ = S.last.id && qById(S.last.id) ? qById(S.last.id) : null;
  const nextUnfinished = (QUESTIONS.find(q => st(q.id) !== 'understood' && st(q.id) !== 'solved') || QUESTIONS[0]).id;
  app.innerHTML = `
  <section class="card hero">
    <h1>أهلاً يا إمام — ${c.total} سؤال من مادة الإحصاء التطبيقي</h1>
    <div class="ring-wrap">
      ${ringSvg(c.pct)}
      <div class="figures">
        <div class="fig"><span>محلول / متفهم</span><b>${c.done}</b></div>
        <div class="fig"><span>يحتاج مراجعة</span><b>${c.review}</b></div>
        <div class="fig"><span>قيد التعلم</span><b>${c.learning}</b></div>
        <div class="fig"><span>لسه ما بدأتش</span><b>${c.new}</b></div>
      </div>
    </div>
    <div class="actions">
      <button class="btn primary" onclick="go('#/q/${lastQ ? lastQ.id : nextUnfinished}')">${lastQ ? 'كمّل من حيث وقفت' : 'ابدأ من أول سؤال'}</button>
      <button class="btn" onclick="go('#/list')">كل الأسئلة</button>
      <button class="btn" onclick="go('#/laws')">القوانين</button>
      <button class="btn" onclick="go('#/game')">لعبة القوانين</button>
    </div>
  </section>

  <div class="section-title"><h2>المواضيع</h2><span>اضغط على موضوع تشوف أسئلته</span></div>
  <div class="card">
    ${topics.map(t => `
      <button class="topic-row" onclick="filterTopic('${esc(t.name)}')">
        <span class="tn">${esc(t.name)}</span>
        <span class="tm">${t.done}/${t.n}</span>
        <span class="tbar"><i style="width:${Math.round(t.done / t.n * 100)}%"></i></span>
      </button>`).join('')}
  </div>`;
}
function filterTopic(name) { S.topic = name; S.diff = 'all'; save(); go('#/list'); }

/* ---------- list ---------- */
function renderList() {
  const topics = topicCounts();
  const diffOpts = [['all', 'كل المستويات'], ['easy', 'سهل'], ['medium', 'متوسط'], ['hard', 'صعب']];
  const stOpts = [['all', 'كل الحالات'], ...STATUS.map(s => [s.k, s.label])];
  let items = QUESTIONS.filter(q => (S.topic === 'all' || q.topic === S.topic) && (S.diff === 'all' || q.difficulty === S.diff));
  app.innerHTML = `
  <div class="card filters">
    <div class="frow"><span class="fname">الموضوع</span>
      <button class="chip ${S.topic === 'all' ? 'on' : ''}" onclick="setF('topic','all')">الكل (${QUESTIONS.length})</button>
      ${topics.map(t => `<button class="chip ${S.topic === t.name ? 'on' : ''}" onclick="setF('topic','${esc(t.name)}')">${esc(t.name)} (${t.n})</button>`).join('')}
    </div>
    <div class="frow"><span class="fname">الصعوبة</span>
      ${diffOpts.map(([k, l]) => `<button class="chip ${S.diff === k ? 'on' : ''}" onclick="setF('diff','${k}')">${l}</button>`).join('')}
    </div>
  </div>
  <div class="section-title"><h2>${items.length} سؤال</h2><span>كل سؤال برقمه — الحل ما يظهرش غير لما تفتحه</span></div>
  <div class="card" id="qlist">
    ${items.length ? items.map(q => {
      const s = st(q.id);
      const cls = s === 'understood' || s === 'solved' ? 'done' : (s === 'review' ? 'rev' : '');
      const prog = (S.step[q.id] || 0) > 0 ? `خطوة ${Math.min((S.step[q.id] || 0) + 1, q.steps.length)}/${q.steps.length}` : '';
      return `<button class="qrow" onclick="go('#/q/${q.id}')">
        <span class="num ${cls}">${q.id}</span>
        <span>
          <span class="qt">${esc(q.question)}</span>
          <span class="qm">
            <span class="badge topic">${esc(q.topic)}</span>
            <span class="badge ${q.difficulty}">${DIFF[q.difficulty] || q.difficulty}</span>
            ${prog ? `<span class="small muted">${prog}</span>` : ''}
          </span>
        </span>
        <span class="right"><span class="badge st-${s}">${STATUS_LABEL[s]}</span></span>
      </button>`;
    }).join('') : `<div class="empty">مفيش أسئلة بالفلتر ده.</div>`}
  </div>`;
}
function setF(k, v) { S[k] = v; save(); render(); }
