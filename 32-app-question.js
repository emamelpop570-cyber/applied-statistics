/* ---------- question + tutor ---------- */
let CUR = null;
const UI = { hint: false, explain: -1 };

const lawsFor = id => (window.LAWS || []).filter(l => (l.ids || []).includes(Number(id)));
const SYM = {
  'Sum(fm^2)': 'مجموع (تكرار الفئة × مربع مركز الفئة)', 'Sum(fm)': 'مجموع (تكرار الفئة × مركز الفئة)',
  'Sum(x)': 'مجموع القيم', 'Sum(xy)': 'مجموع حاصل ضرب x في y', 'Sum(x^2)': 'مجموع مربعات x',
  'Sum(d^2)': 'مجموع مربعات فروق الرتب', 'Sum(f)': 'مجموع التكرارات', 'Sum(f_i)': 'مجموع التكرارات',
  'Sum(x - mu)^2': 'مجموع مربعات انحرافات القيم عن الوسط', 'Sum(x - x_bar)': 'مجموع انحرافات القيم عن الوسط',
  'F_prev': 'التكرار المتجمع السابق للفئة الوسيطية', 'f_median': 'تكرار الفئة الوسيطية',
  'x_bar': 'الوسط الحسابي للعينة', 'sigma^2': 'التباين', 'sigma': 'الانحراف المعياري',
  'S^2': 'تباين العينة', 'r_s': 'معامل ارتباط سبيرمان للرتب', 'r^2': 'معامل التحديد',
  'y_hat': 'القيمة التقديرية لـ y', 'P(A cap B)': 'احتمال تقاطع A و B', 'P(A cup B)': 'احتمال اتحاد A و B',
  'P(B|A)': 'الاحتمال الشرطي لـ B بشرط A', 'P(A)': 'احتمال الحدث A', 'P(E)': 'احتمال الحدث E',
  'Var(X)': 'تباين المتغير العشوائي', 'E(X)': 'القيمة المتوقعة', 'mu': 'الوسط الحسابي (المتوسط)',
  'n': 'عدد المفردات / المحاولات', 'f': 'تكرار الفئة', 'm': 'مركز الفئة', 'C': 'طول الفئة',
  'L': 'الحد الأدنى للفئة الوسيطية', 'DA': 'فرق تكرار الفئة المنوالية عن السابقة', 'DB': 'فرق تكرار الفئة المنوالية عن اللاحقة',
  'Z': 'الدرجة المعيارية', 'z': 'الدرجة المعيارية', 'b': 'ميل خط الانحدار', 'a': 'الحد الثابت (قيمة y عند x = 0)',
  'p': 'احتمال النجاح', 'q': 'احتمال الفشل', 'r': 'معامل الارتباط', 'c': 'عدد الفئات', 'w': 'طول الفئة',
  'Range': 'المدى', 'Max': 'أكبر قيمة', 'Min': 'أصغر قيمة', 'Median': 'الوسيط', 'Mode': 'المنوال',
  'Mean': 'الوسط الحسابي', 'Order': 'رتبة/ترتيب الوسيط', 'x': 'قيمة المتغير المستقل', 'y': 'قيمة المتغير التابع'
};
function symbolsIn(text) {
  return Object.keys(SYM).filter(k => text.includes(k)).sort((a, b) => b.length - a.length).slice(0, 6)
    .map(k => [k, SYM[k]]);
}

function renderQuestion(id) {
  const q = qById(id);
  if (!q) { app.innerHTML = '<div class="empty">السؤال مش موجود.</div>'; return; }
  if (!CUR || CUR.id !== q.id) { UI.hint = false; UI.explain = -1; }
  CUR = q;
  app.innerHTML = '<div id="qwrap"></div>';
  paintQuestion();
}

function paintQuestion() {
  const q = CUR, total = q.steps.length, idx = stepOf(q.id), all = idx >= total - 1;
  const laws = lawsFor(q.id);
  const status = st(q.id);
  const body = q.steps.slice(0, idx + 1).map((s, i) => `
    <div class="step ${i === idx ? 'current' : ''}">
      <h5><i>${i + 1}</i>${esc(s.title)}${s.fixed ? '<span class="fixbadge">تصحيح حسابي</span>' : ''}</h5>
      ${rich(s.body)}
      ${s.fixed ? `<div class="fixnote">${s.fixNote ? esc(s.fixNote) : 'الرقم اللي كان مقطوع أو غلط في المصدر اتصلح، والباقي زي ما هو.'}</div>` : ''}
      ${UI.explain === i ? explainBlock(q, i) : ''}
    </div>`).join('');

  document.getElementById('qwrap').innerHTML = `
  <div class="qhead">
    <button class="btn ghost" onclick="go('#/list')">كل الأسئلة</button>
    <span class="n">السؤال ${q.id} من ${QUESTIONS.length}</span>
    <span class="badge">${esc(q.topic)}</span>
    <span class="badge ${q.difficulty}">${DIFF[q.difficulty] || q.difficulty}</span>
    <span class="badge st-${status}">${STATUS_LABEL[status]}</span>
  </div>
  <div class="qtext">${inlineText(q.question)}
    <span class="src">المصدر: <span dir="ltr" style="unicode-bidi:isolate">${esc(q.source)}</span></span>
  </div>
  ${q.options && q.options.length ? `<ul class="options">${q.options.map(o => `<li>${inlineText(o)}</li>`).join('')}</ul>` : ''}

  ${laws.length ? `<div class="lawpin">
      <h4>القانون المستخدم</h4>
      <div class="nm">${esc(laws[0].name)}</div>
      <div class="fblock">${esc(laws[0].formula)}</div>
      <details><summary>معنى الرموز${laws.length > 1 ? ' · و' + (laws.length - 1) + ' قانون تاني للسؤال' : ''}</summary>
        <ul>${laws.map(l => `<li><b>${esc(l.name)}</b>${l === laws[0] ? '' : `: <span class="fblock" style="display:inline-block;margin:6px 0;padding:4px 8px">${esc(l.formula)}</span>`}
          <ul>${l.symbols.map(([k, v]) => `<li><bdi dir="ltr">${esc(k)}</bdi> = ${esc(v)}</li>`).join('')}</ul></li>`).join('')}</ul>
      </details>
    </div>` : ''}

  <div class="stepcount">
    <span>الخطوة ${idx + 1} من ${total}</span>
    <span class="dots">${q.steps.map((_, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</span>
  </div>
  <div class="steps">${body}</div>
  ${UI.hint ? hintBlock(q, idx) : ''}
  ${all ? answerBlock(q, status) : ''}
  <div class="controls">
    <button class="btn" onclick="toggleHint()">تلميح</button>
    <button class="btn" onclick="explainStep()">شرح الخطوة</button>
    <button class="btn" onclick="showSolution()" ${all ? 'disabled' : ''}>أرني الحل</button>
    <button class="btn ${all ? '' : 'primary'}" onclick="nextStep()" ${all ? 'disabled' : ''}>الخطوة التالية</button>
    <button class="btn ${all ? 'primary' : ''}" onclick="nextQuestion()">السؤال التالي</button>
  </div>`;
}

function hintBlock(q, idx) {
  const law = lawsFor(q.id)[0];
  const step = q.steps[idx];
  return `<div class="hint"><h6>تلميح</h6>
    <p class="ar">المسألة ${q.steps.length} خطوات وإنت عند «${esc(step.title)}».</p>
    ${law ? `<p class="ar">القانون اللي محتاجه اسمه «${esc(law.name)}» — موجود فوق السؤال.</p>` : ''}
    <p class="ar">جرّب تحدد المعطيات والمطلوب الأول قبل ما تبص على الحل. مفيش إجابة هنا — دي مجرد دفعة تبدأ بيها.</p>
  </div>`;
}

function explainBlock(q, i) {
  const s = q.steps[i];
  const lines = s.body.split('\n').map(x => x.trim()).filter(Boolean);
  const lab = l => /قانون|قاعدة|القاعدة|تعريف/.test(l) ? 'القانون' : (/تعويض|التعويض/.test(l) ? 'التعويض بالأرقام' : (/ناتج|نتيجة|النتيجة|قرار|approx/.test(l) ? 'الناتج' : 'الشرح'));
  return `<div class="explain">
    <h6>شرح الخطوة ${i + 1} بشكل أبسط</h6>
    ${lines.map(l => `<p class="ar"><b>${lab(l)}:</b></p>${rich(l)}`).join('')}
    <p class="ar" style="font-size:12px;color:var(--muted)">ده نفس كلام الخطوة من الملف، مفكوك سطر سطر — مفيش رقم أو قانون اتغير.</p>
  </div>`;
}

function answerBlock(q, status) {
  return `<div class="answer-card">
      <b>الإجابة النهائية</b>
      <div class="val">${inlineText(q.answer)}</div>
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
  UI.explain = -1; save(); paintQuestion();
  scrollStepIntoView();
}
function showSolution() {
  const q = CUR, idx = stepOf(q.id);
  if (idx >= q.steps.length - 1) { toast('إنت خلصت كل خطوات السؤال ده'); return; }
  S.step[q.id] = idx + 1;
  if (st(q.id) === 'new') S.status[q.id] = 'learning';
  UI.explain = -1; save(); paintQuestion();
  scrollStepIntoView();
}
function scrollStepIntoView() {
  const steps = document.querySelectorAll('.step');
  const last = steps[steps.length - 1];
  if (last) last.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function setStatus(k) {
  S.status[CUR.id] = k;
  if (k === 'new') { S.step[CUR.id] = 0; }
  save(); paintQuestion();
  toast('اتسجل: ' + STATUS_LABEL[k]);
}
function nextQuestion() {
  const next = QUESTIONS.find(q => q.id === CUR.id + 1);
  if (!next) { toast('ده آخر سؤال في البنك'); go('#/list'); return; }
  go('#/q/' + next.id);
}
