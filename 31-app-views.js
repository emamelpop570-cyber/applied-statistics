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

  <section class="card dash">
    <div class="dash-row">
      <div class="lvl">
        <span class="lv-name">${esc(levelOf(S.xp).name)}</span>
        <span class="lv-xp">${S.xp || 0} نقطة</span>
      </div>
      <div class="lvl-bar"><i style="width:${levelOf(S.xp).pct}%"></i></div>
      <div class="lvl-next">${levelOf(S.xp).next ? ('بعدها: ' + esc(levelOf(S.xp).next) + ' عند ' + levelOf(S.xp).to) : 'أعلى مستوى'}</div>
    </div>
    <div class="dash-figs">
      <div class="dfig"><b>${S.streak.days || 0}</b><span>أيام متتابعة</span></div>
      <div class="dfig"><b>${doneCount()}</b><span>سؤال خلصته</span></div>
      <div class="dfig"><b>${helpReliance()}%</b><span>اعتماد على المساعدة</span></div>
      <div class="dfig"><b>${(S.badges || []).length}/${BADGES.length}</b><span>شارات</span></div>
    </div>
    <div class="badges">
      ${BADGES.map(b => `<span class="badge-chip ${(S.badges || []).indexOf(b.k) >= 0 ? 'on' : ''}">${esc(b.label)}</span>`).join('')}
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

/* ---------- map of stations + plain list ---------- */
function nodeClass(id) {
  const s = st(id);
  if (s === 'understood') return 'n-ok';
  if (s === 'solved') return 'n-solved';
  if (s === 'review') return 'n-rev';
  if (s === 'learning' || (S.step[id] || 0) > 0) return 'n-run';
  return 'n-new';
}
function renderList() {
  const topics = topicCounts();
  const diffOpts = [['all', 'كل المستويات'], ['easy', 'سهل'], ['medium', 'متوسط'], ['hard', 'صعب']];
  const inFilter = q => (S.topic === 'all' || q.topic === S.topic) && (S.diff === 'all' || q.difficulty === S.diff);
  const items = QUESTIONS.filter(inFilter);
  const mode = S.viewMode || 'map';
  app.innerHTML = `
  <div class="card filters">
    <div class="frow"><span class="fname">الموضوع</span>
      <button class="chip ${S.topic === 'all' ? 'on' : ''}" onclick="setF('topic','all')">الكل (${QUESTIONS.length})</button>
      ${topics.map(t => `<button class="chip ${S.topic === t.name ? 'on' : ''}" onclick="setF('topic','${esc(t.name)}')">${esc(t.name)} (${t.n})</button>`).join('')}
    </div>
    <div class="frow"><span class="fname">الصعوبة</span>
      ${diffOpts.map(([k, l]) => `<button class="chip ${S.diff === k ? 'on' : ''}" onclick="setF('diff','${k}')">${l}</button>`).join('')}
      <button class="chip viewtoggle" onclick="setF('viewMode','${mode === 'map' ? 'list' : 'map'}')">${mode === 'map' ? 'قائمة' : 'خريطة'}</button>
    </div>
  </div>
  ${mode === 'map' ? `
  <div class="route">
    ${topics.map(t => {
      const ids = t.ids.filter(id => items.some(q => q.id === id));
      if (!ids.length) return '';
      return `<section class="station">
        <div class="shead"><span class="sdot"></span><h3>${esc(t.name)}</h3><span class="sm">${t.done}/${t.n}</span></div>
        <div class="nodes">${ids.map(id => `<button class="node ${nodeClass(id)}" onclick="go('#/q/${id}')" title="سؤال ${id}">${id}</button>`).join('')}</div>
      </section>`;
    }).join('')}
  </div>
  <div class="legend">
    <span><i class="lg n-new"></i>ما بدأتش</span>
    <span><i class="lg n-run"></i>قيد التعلم</span>
    <span><i class="lg n-rev"></i>يحتاج مراجعة</span>
    <span><i class="lg n-ok"></i>تم فهمه</span>
    <span><i class="lg n-solved"></i>حُلّ بنفسي</span>
  </div>` : `
  <div class="card">
    ${items.length ? items.map(q => {
      const s = st(q.id);
      const cls = s === 'understood' || s === 'solved' ? 'done' : (s === 'review' ? 'rev' : '');
      const prog = (S.step[q.id] || 0) > 0 ? `خطوة ${Math.min((S.step[q.id] || 0) + 1, q.steps.length)}/${q.steps.length}` : '';
      return `<button class="qrow" onclick="go('#/q/${q.id}')">
        <span class="num ${cls}">${q.id}</span>
        <span>
          <span class="qt">${esc(q.question)}</span>
          <span class="qm"><span class="badge">${esc(q.topic)}</span><span class="badge ${q.difficulty}">${DIFF[q.difficulty] || q.difficulty}</span>${prog ? `<span class="small muted">${prog}</span>` : ''}</span>
        </span>
        <span class="right"><span class="badge st-${s}">${STATUS_LABEL[s]}</span></span>
      </button>`;
    }).join('') : `<div class="empty">مفيش أسئلة بالفلتر ده.</div>`}
  </div>`}`;
}
function setF(k, v) { S[k] = v; save(); render(); }
