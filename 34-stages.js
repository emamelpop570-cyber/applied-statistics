/* ============================================================
   34-stages.js — Build Your Solution.
   Stages are DERIVED from each question's own steps. Nothing is
   authored here: no new text, no new numbers, no new answers.
   Each stage keeps a pointer back to the step it came from, and
   the interaction is chosen from what that step actually contains.
   ============================================================ */

const STAGE_ACTION = {
  data: 'اقرأ المعطيات',
  law: 'اختار القانون',
  symbols: 'اعرف الرموز',
  substitute: 'التعويض في القانون',
  result: 'احسب الناتج',
  interpret: 'فسّر الناتج',
  explain: 'اقرأ الخطوة'
};

const STAGE_KINDS = {
  data:      { label: 'المعطيات',      hint: 'حدد الأرقام اللي في السؤال' },
  law:       { label: 'القانون',        hint: 'اختار القانون المناسب' },
  symbols:   { label: 'الرموز',         hint: 'اعرف معنى كل رمز' },
  substitute:{ label: 'التعويض',        hint: 'حط الأرقام مكان الرموز' },
  result:    { label: 'الناتج',         hint: 'احسب الناتج' },
  interpret: { label: 'التفسير',        hint: 'فسّر الناتج' },
  explain:   { label: 'الشرح',          hint: 'اقرأ الخطوة' }
};

const RE_DATA = /استخراج|المعطيات|مراكز الفئات|عمود التكرار|ترتيب البيانات/;
const RE_LAW = /قانون|القاعدة|تعريف/;
const RE_SYM = /الرموز|معنى الرمز|معاني/;
const RE_SUB = /تعويض|التعويض/;
const RE_RES = /ناتج|النتيجة|approx|يساوي/;
const RE_INT = /تفسير|قرار|إذاً|الوصف|يعني/;

/* the last number in the step body is the step's own answer, exactly as printed */
function stepValue(body) {
  const nums = String(body || '').match(/\d+(?:[.,]\d+)?/g) || [];
  if (!nums.length) return null;
  return nums[nums.length - 1].replace(',', '.');
}

/* the quantity a stage asks for, named from the step's own symbols */
/* a formula shown above the box must never contain the number being asked for */
function hasNum(str, val) {
  if (!val) return false;
  const v = String(val).replace('.', '\\.');
  return new RegExp('(^|[^0-9])' + v + '($|[^0-9])').test(String(str));
}
function safeFormula(tail, val) {
  const f = String(tail || '').trim();
  if (!f) return '';
  if (!hasNum(f, val)) return f;
  const parts = f.split('=').map(x => x.trim()).filter(Boolean);
  if (parts.length <= 1) return '';
  if (parts.length === 2) return parts[0] + ' =';
  const pick = /[0-9]/.test(parts[1]) ? parts[0] + ' = ' + parts[1] : parts[0] + ' = ' + parts[2];
  return hasNum(pick, val) ? parts[0] + ' =' : pick;
}

function stageAsk(step, kind) {
  const lines = String(step.body || '').split('\n').map(l => l.trim()).filter(Boolean);
  const eq = lines.filter(l => /=/.test(l));
  const last = eq.length ? eq[eq.length - 1] : '';
  const tail = last.includes(':') ? last.split(':').pop().trim() : last;
  const m = tail.match(/^([A-Za-z_][A-Za-z0-9_^(). ]*?)\s*=/);
  const sym = m ? m[1].trim() : '';
  const val = stepValue(step.body);
  /* only a clean Latin computation is shown above the box; Arabic prose would read backwards and can leak the answer */
  const clean = tail && !/[\u0600-\u06FF]/.test(tail);
  const formula = clean ? safeFormula(tail, val) : '';
  if (kind === 'substitute') {
    return { label: 'اكتب ناتج التعويض', formula: formula };
  }
  if (kind === 'result') {
    return { label: sym ? ('اكتب قيمة ' + sym + ' بعد الحساب') : 'اكتب الناتج النهائي للخطوة', formula: formula };
  }
  if (kind === 'data') {
    return { label: 'اقرأ المعطيات في الخطوة دي', formula: '' };
  }
  return { label: 'اقرأ الخطوة وبعدها كمّل', formula: '' };
}

function stageKindOf(step) {
  const title = String(step.title || '');
  const body = String(step.body || '');
  if (RE_SYM.test(title) || RE_SYM.test(body)) return 'symbols';
  if (RE_LAW.test(title)) return 'law';
  const hasEq = /=/.test(body);
  /* a substituted formula: a symbol, then '=', then numbers (m1 = (10 + 20) / 2) */
  const substituted = /[A-Za-z_][A-Za-z0-9_]*\s*=\s*\(?\s*\d/.test(body) || /=\s*\d[\d.,]*\s*[+\-*/]/.test(body);
  if (hasEq && (RE_SUB.test(title) || substituted)) return 'substitute';
  if (hasEq && RE_RES.test(title + ' ' + body)) return 'result';
  if (hasEq && /=\s*\d/.test(body)) return 'result';
  if (RE_DATA.test(title)) return 'data';
  if (RE_INT.test(title + ' ' + body)) return 'interpret';
  return 'explain';
}

/* one stage per step, in order, each with the interaction its content supports */
function deriveStages(q) {
  const law = (window.LAWS || []).find(l => (l.ids || []).includes(Number(q.id))) || null;
  const lastIdx = (q.steps || []).length - 1;
  return (q.steps || []).map((s, i) => {
    let kind = stageKindOf(s);
    /* the step that produces the question's answer is the result stage */
    if (i === lastIdx && kind === 'substitute') kind = 'result';
    const value = stepValue(s.body);
    const ask = stageAsk(s, kind);
    const prevTitle = i > 0 ? String((q.steps[i - 1] || {}).title || '').replace(/^الخطوة\s*\d+\s*[:：]\s*/, '') : '';
    const ownTitle = String(s.title || '').replace(/^الخطوة\s*\d+\s*[:：]\s*/, '');
    /* read steps get one check built only from the question's own step titles */
    let check = null;
    if (kind === 'explain' || kind === 'data' || kind === 'interpret') {
      const clean = x => String(x || '').replace(/^الخطوة\s*\d+\s*[:：]\s*/, '').trim();
      const own = clean(s.title);
      const seen = {};
      seen[own] = 1;
      const others = (q.steps || []).map((o, k) => k === i ? '' : clean(o.title)).filter(x => {
        if (!x || seen[x]) return false;
        seen[x] = 1;
        return true;
      });
      const shortEnough = x => x.length <= 40;
      if (own && own.length <= 40 && others.length >= 2 && shortEnough(others[0]) && shortEnough(others[1])) {
        /* fixed order per question+step so the right answer never moves between renders */
        const base = [own, others[0], others[1]];
        const rot = (Number(q.id) + i) % 3;
        const opts = base.slice(rot).concat(base.slice(0, rot));
        check = { label: 'الخطوة دي بتعمل إيه؟', options: opts, correct: opts.indexOf(own) };
      }
    }
    return {
      index: i,
      kind: kind,
      check: check,
      askLabel: ask.label,
      askFormula: ask.formula,
      action: STAGE_ACTION[kind] || 'الخطوة',
      showTitle: (function () {
        if (!ownTitle || ownTitle === prevTitle) return false;
        if (ownTitle.length > 30) return false;
        const w = ownTitle.split(/\s+/);
        for (let k = 1; k < w.length; k++) if (w[k] === w[k - 1]) return false;
        return true;
      })(),
      title: String(s.title || '').replace(/^الخطوة\s*\d+\s*[:：]\s*/, ''),
      body: s.body || '',
      value: value,
      law: kind === 'law' ? lawFor(q, i) : law,
      /* a stage can always fall back to asking for the step's own value */
      input: value && (kind === 'substitute' || kind === 'result')
    };
  });
}

/* two decoy laws from the same topic, for the "pick the law" stage */
/* a distractor must not fit the question, and should be one a student would reach for */
function lawScore(l, right) {
  let s = 0;
  const rw = String(right.name).split(/\s+/).filter(w => w.length > 2);
  rw.forEach(w => { if (String(l.name).indexOf(w) >= 0) s += 2; });
  const rs = (right.symbols || []).map(x => x[0]);
  (l.symbols || []).forEach(x => { if (rs.indexOf(x[0]) >= 0) s += 1; });
  if (String(l.formula || '') === String(right.formula || '')) s -= 5;
  return s;
}
function lawFor(q, stepIndex) {
  const all = window.LAWS || [];
  const fits = all.filter(l => (l.ids || []).includes(Number(q.id)));
  if (!fits.length) return null;
  if (fits.length === 1) return fits[0];
  const step = (q.steps || [])[stepIndex] || {};
  const text = String(step.title || '') + ' ' + String(step.body || '');
  let best = fits[0], bestScore = -1;
  fits.forEach(l => {
    const words = String(l.name).split(/\s+/).filter(w => w.length > 2);
    let s = 0;
    words.forEach(w => { if (text.indexOf(w) >= 0) s += 2; });
    (l.symbols || []).forEach(x => { if (text.indexOf(x[0]) >= 0) s += 1; });
    if (s > bestScore) { bestScore = s; best = l; }
  });
  return best;
}

function lawChoices(q, stepIndex) {
  const all = window.LAWS || [];
  const right = lawFor(q, stepIndex);
  if (!right) return [];
  /* never offer a law that also serves this question */
  const fits = l => (l.ids || []).includes(Number(q.id));
  const pool = all.filter(l => l !== right && !fits(l) && String(l.formula || '') !== String(right.formula || ''));
  const ranked = (arr) => arr.slice().sort((a, b) => lawScore(b, right) - lawScore(a, right));
  const same = ranked(pool.filter(l => l.topic === right.topic));
  const others = ranked(pool.filter(l => l.topic !== right.topic));
  const picked = same.slice(0, 2);
  while (picked.length < 2 && others.length) picked.push(others.shift());
  /* the right law must not always sit first: fixed per question+step, so the
     order is the same on every visit but varies from one question to another */
  const list = [right].concat(picked);
  let seed = (Number(q.id) * 37 + Number(stepIndex) * 11 + 5) % 2147483647;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}

function stagesSummary() {
  const rows = [];
  (window.QUESTIONS || []).forEach(q => {
    const st = deriveStages(q);
    rows.push({ id: q.id, n: st.length, kinds: st.map(s => s.kind).join(',') });
  });
  return rows;
}
