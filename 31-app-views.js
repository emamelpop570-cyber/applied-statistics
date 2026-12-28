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
      <button class="btn" onclick="go('#/challenge')">تحدي اليوم</button>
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

  <section class="card">
    <div class="shead"><h3>خريطة التحديات</h3><span class="sm">${c.done}/${c.total}</span></div>
    <div class="nodes map50">${QUESTIONS.map(q => `<button class="node ${nodeClass(q.id)}" onclick="go('#/q/${q.id}')" title="سؤال ${q.id}">${q.id}</button>`).join('')}</div>
    <div class="legend">
      <span><i class="lg n-new"></i>ما بدأتش</span>
      <span><i class="lg n-run"></i>قيد التعلم</span>
      <span><i class="lg n-rev"></i>يحتاج مراجعة</span>
      <span><i class="lg n-ok"></i>تم فهمه</span>
      <span><i class="lg n-solved"></i>حُلّ بنفسي</span>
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


/* ---------- daily challenge ---------- */
function challengeSeed() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}
function ensureChallenge() {
  const today = String(challengeSeed());
  const C = S.challenge || (S.challenge = { day: '', ids: [], done: [], rewarded: false });
  if (C.day === today && C.ids && C.ids.length) return C;
  /* five questions: what needs review first, then unfinished, then the harder ones */
  const score = q => {
    const s = st(q.id);
    if (s === 'review') return 0;
    if (s === 'learning') return 1;
    if (s === 'new') return 2;
    return 3;
  };
  const seed = challengeSeed();
  const pool = QUESTIONS.slice().sort((a, b) => {
    const d = score(a) - score(b);
    if (d) return d;
    return ((a.id * 7919 + seed) % 97) - ((b.id * 7919 + seed) % 97);
  });
  C.day = today; C.ids = pool.slice(0, 5).map(q => q.id); C.done = []; C.rewarded = false;
  save();
  return C;
}
function challengeDone(C) {
  return (C.ids || []).filter(id => {
    const s = st(id);
    return s === 'understood' || s === 'solved';
  });
}
function renderChallenge() {
  const C = ensureChallenge();
  const done = challengeDone(C);
  const finished = done.length >= C.ids.length;
  if (finished && !C.rewarded) {
    C.rewarded = true; addXp(15); touchStreak(); checkBadges(); save();
    toast('خلصت تحدي اليوم: +15 نقطة');
  }
  app.innerHTML = `
  <section class="card">
    <h1>تحدي اليوم</h1>
    <p style="font-size:13.5px;color:var(--muted);margin:6px 0 14px">
      خمس أسئلة مختارة من اللي محتاج مراجعة الأول. خلّص السؤال في «ابنِ الحل» أو قيّم نفسك «تم فهمه» أو «حُلّ بنفسي» ويتحسب.
    </p>
    <div class="dash-figs" style="margin:0 0 12px">
      <div class="dfig"><b>${done.length}/${C.ids.length}</b><span>خلصت في التحدي</span></div>
      <div class="dfig"><b>${C.rewarded ? 15 : 0}</b><span>نقاط التحدي</span></div>
    </div>
    ${C.ids.map(id => {
      const q = qById(id);
      if (!q) return '';
      const s = st(id);
      const ok = s === 'understood' || s === 'solved';
      return `<button class="topic-row" onclick="go('#/q/${id}')">
        <span class="tn">${ok ? '✓ ' : ''}السؤال ${id} — ${esc(q.topic)}</span>
        <span class="tm">${STATUS_LABEL[s]}</span>
      </button>`;
    }).join('')}
    <div class="actions" style="margin-top:14px">
      <button class="btn primary" onclick="go('#/q/${C.ids.find(id => { const s = st(id); return s !== 'understood' && s !== 'solved'; }) || C.ids[0]}')">${finished ? 'راجع التحدي' : 'ابدأ التحدي'}</button>
      <button class="btn" onclick="go('#/list')">كل الأسئلة</button>
    </div>
  </section>`;
}
