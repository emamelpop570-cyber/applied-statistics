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
    return {
      index: i,
      kind: kind,
      askLabel: ask.label,
      askFormula: ask.formula,
      action: STAGE_ACTION[kind] || 'الخطوة',
      showTitle: ownTitle && ownTitle !== prevTitle && ownTitle.length <= 45,
      title: String(s.title || '').replace(/^الخطوة\s*\d+\s*[:：]\s*/, ''),
      body: s.body || '',
      value: value,
      law: law,
      /* a stage can always fall back to asking for the step's own value */
      input: value && (kind === 'substitute' || kind === 'result')
    };
  });
}

/* two decoy laws from the same topic, for the "pick the law" stage */
function lawChoices(q) {
  const all = window.LAWS || [];
  const right = all.find(l => (l.ids || []).includes(Number(q.id)));
  if (!right) return [];
  const sameTopic = all.filter(l => l !== right && l.topic === right.topic).slice(0, 2);
  const filler = all.filter(l => l !== right && !sameTopic.includes(l)).slice(0, 2 - sameTopic.length);
  return [right].concat(sameTopic, filler).sort(() => 0);
}

function stagesSummary() {
  const rows = [];
  (window.QUESTIONS || []).forEach(q => {
    const st = deriveStages(q);
    rows.push({ id: q.id, n: st.length, kinds: st.map(s => s.kind).join(',') });
  });
  return rows;
}
