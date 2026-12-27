/* ---------- laws ---------- */
const TOPIC_ORDER = ['الوسط الحسابي', 'الوسيط والمنوال', 'مقاييس التشتت', 'التوزيع التكراري', 'الاحتمالات', 'توزيع ذات الحدين', 'التوزيع الطبيعي', 'الارتباط', 'مستويات القياس', 'أخرى'];
function renderLaws() {
  const groups = new Map();
  (window.LAWS || []).forEach(l => { if (!groups.has(l.topic)) groups.set(l.topic, []); groups.get(l.topic).push(l); });
  const order = [...groups.keys()].sort((a, b) => {
    const ia = TOPIC_ORDER.indexOf(a), ib = TOPIC_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  app.innerHTML = `
  <div class="card pad">
    <h1 style="font-size:19px">القوانين المستخدمة في الـ50 سؤال</h1>
    <p class="muted small" style="margin-top:6px">كل قانون هنا مأخوذ من خطوات حل الأسئلة نفسها — الصيغة زي ما هي في الملف، ومعاها معنى كل رمز وإمتى تستخدمه. مفيش قانون زيادة على اللي الأسئلة استخدمته.</p>
  </div>
  ${order.map(t => `
    <div class="law-topic">
      <h3>${esc(t)} <em>${groups.get(t).length} قانون</em></h3>
      ${groups.get(t).map(l => `
        <div class="law">
          <div class="nm">${esc(l.name)}</div>
          <div class="fblock">${esc(l.formula)}</div>
          <div class="sym"><dl>${l.symbols.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
          <div class="when"><b>إمتى تستخدمه:</b> ${esc(l.when)}</div>
          <div class="use"><span class="small muted">أسئلة:</span>${(l.ids || []).map(id => `<button class="chip" onclick="go('#/q/${id}')">${id}</button>`).join('')}</div>
        </div>`).join('')}
    </div>`).join('')}`;
}

/* ---------- game ---------- */
let G = null;
const rnd = n => Math.floor(Math.random() * n);
const shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

function startGame() {
  const laws = (window.LAWS || []).filter(l => l.formula && l.name && !/[\u0600-\u06FF]/.test(l.formula));
  const picked = shuffle(laws).slice(0, 5);
  const items = picked.map((law, i) => {
    const mode = i % 2 === 0 ? 'name' : 'blank';
    if (mode === 'name') {
      const wrong = shuffle(laws.filter(l => l.name !== law.name)).slice(0, 3).map(l => l.name);
      const opts = shuffle([law.name, ...wrong]);
      return { mode, law, prompt: 'القانون ده اسمه إيه؟', formula: law.formula, options: opts, correct: opts.indexOf(law.name) };
    }
    const toks = [...new Set((law.formula.match(/[A-Za-z_][A-Za-z0-9_^]*/g) || []))].filter(t => t.length > 1 && t !== 'sqrt');
    const tok = toks[rnd(toks.length)] || 'n';
    const others = shuffle([...new Set(laws.flatMap(l => (l.formula.match(/[A-Za-z_][A-Za-z0-9_^]*/g) || [])))])
      .filter(t => t !== tok && t.length > 1 && t !== 'sqrt').slice(0, 3);
    const opts = shuffle([tok, ...others]);
    return { mode, law, prompt: 'كمّل الصيغة: إيه الجزء الناقص؟', formula: law.formula.split(tok).join('؟؟؟'), options: opts, correct: opts.indexOf(tok) };
  });
  G = { items, i: 0, score: 0, answered: null };
  renderGame();
}
function answerGame(k) {
  if (G.answered !== null) return;
  G.answered = k;
  if (k === G.items[G.i].correct) G.score++;
  renderGame();
}
function nextGame() {
  G.i++; G.answered = null;
  if (G.i >= G.items.length) {
    S.plays = (S.plays || 0) + 1;
    if (G.score > (S.best || 0)) S.best = G.score;
    save();
  }
  renderGame();
}
function renderGame() {
  if (!G) {
    app.innerHTML = `
    <div class="card game-card">
      <h1 style="font-size:19px">لعبة القوانين</h1>
      <p class="muted small" style="margin-top:8px">5 لفات قصيرة: مرة تشوف الصيغة وتختار اسمها، ومرة تشوف الاسم والصيغة ناقصة وتكمّلها. الهدف إن القانون يثبت في دماغك من غير حفظ أعمى.</p>
      <div class="actions"><button class="btn primary" onclick="startGame()">ابدأ الجولة</button></div>
      ${S.best ? `<p class="small muted" style="margin-top:12px">أحسن نتيجة عندك: ${S.best}/5 · عدد الجولات: ${S.plays || 0}</p>` : ''}
    </div>`;
    return;
  }
  if (G.i >= G.items.length) {
    app.innerHTML = `
    <div class="card game-card result">
      <div class="big">${G.score}/5</div>
      <p>${G.score === 5 ? 'كله صح — القوانين واقفة معاك.' : G.score >= 3 ? 'كويس. الجولة اللي بعدها تركّز على اللي غلطت فيه.' : 'لسه محتاج لفة كمان على تبويب «القوانين» الأول.'}</p>
      <div class="game-foot" style="justify-content:center">
        <button class="btn primary" onclick="startGame()">جولة تانية</button>
        <button class="btn" onclick="G=null;renderGame()">رجوع</button>
        <button class="btn soft" onclick="go('#/laws')">شوف القوانين</button>
      </div>
    </div>`;
    return;
  }
  const it = G.items[G.i], a = G.answered;
  app.innerHTML = `
  <div class="card game-card">
    <div class="game-top">
      <span class="round">سؤال ${G.i + 1} من ${G.items.length}</span>
      <span class="score">النقط: ${G.score}</span>
    </div>
    <div class="game-q">${esc(it.prompt)}</div>
    <div class="game-name">${esc(it.law.name)}</div>
    <div class="fblock" style="text-align:center;font-size:14.5px;padding:16px">${esc(it.formula)}</div>
    <div class="game-opts">
      ${it.options.map((o, k) => {
        let cls = '';
        if (a !== null) cls = k === it.correct ? 'ok' : (k === a ? 'no' : '');
        return `<button class="${cls}" ${a !== null ? 'disabled' : ''} onclick="answerGame(${k})">${esc(o)}</button>`;
      }).join('')}
    </div>
    <div class="game-foot">
      <div class="fb">${a === null ? '' : (a === it.correct ? 'صح ✔' : `الغلط — الصح: ${it.mode === 'name' ? esc(it.law.name) : `<span class="mono">${esc(it.options[it.correct])}</span>`}`)}</div>
      ${a === null ? '' : `<button class="btn primary" onclick="nextGame()">${G.i + 1 >= G.items.length ? 'شوف النتيجة' : 'اللي بعده'}</button>`}
    </div>
  </div>`;
}

/* ---------- boot ---------- */
render();
