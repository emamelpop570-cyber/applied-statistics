/* ============================================================
   35-tutor.js — the tutor.
   Two paths behind one interface:
     remote  : POST to the Cloudflare Worker (free tier, no key in the page)
     offline : built from the question's own steps, always available
   The remote path runs only when the student presses a help level
   or sends a message of their own. Never on its own.

   Worker contract (verified live):
     POST https://stats-tutor.emamelpop570.workers.dev/
     body {questionId, stage, helpLevel, question, stepTitle, stepBody, message}
       helpLevel : 1 | 2 | 3   (1 تلميح, 2 اشرح لي, 3 أنقذني)
       question  : data text, max 1200
       stepTitle : max 200
       stepBody  : max 800
       message   : student text, max 800, omitted when empty
     reply {reply, model, cached}
     errors carry an Arabic message to show as-is
   ============================================================ */
const TUTOR_URL = 'https://stats-tutor.emamelpop570.workers.dev/';
const TUTOR_TIMEOUT_MS = 9000;
const LEVEL_NUM = { hint: 1, explain: 2, rescue: 3 };

const clip = (s, n) => String(s == null ? '' : s).slice(0, n);

/* level: 'hint' | 'explain' | 'rescue'  (تلميح / اشرح لي / أنقذني)
   o.message is the student's own words; leave it empty for a help-level press. */
async function askTutor(o) {
  const q = o.question, step = q.steps[o.stageIndex] || {};
  const body = {
    questionId: q.id,
    stage: o.stageKey || ('step' + (o.stageIndex + 1)),
    helpLevel: LEVEL_NUM[o.level] || 1,
    question: clip(q.question, 1200),
    stepTitle: clip(step.title || '', 200),
    stepBody: clip(step.body || '', 800)
  };
  const msg = clip((o.message || '').trim(), 800);
  if (msg) body.message = msg;

  const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), TUTOR_TIMEOUT_MS) : null;
  try {
    const r = await fetch(TUTOR_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined
    });
    if (timer) clearTimeout(timer);
    let data = null;
    try { data = await r.json(); } catch (e) { data = null; }
    if (!r.ok) {
      const notice = (data && (data.message || data.reply || data.error)) || '';
      return {
        text: offlineHelp(q, o.stageIndex, o.level),
        source: 'offline',
        notice: typeof notice === 'string' && /[\u0600-\u06FF]/.test(notice) ? notice : '',
        status: r.status,
        model: ''
      };
    }
    if (!data || !data.reply) throw new Error('tutor empty');
    return { text: String(data.reply), source: 'remote', cached: !!data.cached, model: data.model || '', notice: '' };
  } catch (e) {
    if (timer) clearTimeout(timer);
    return { text: offlineHelp(q, o.stageIndex, o.level), source: 'offline', notice: '', status: 0, model: '' };
  }
}

/* ---- offline tutor: same three levels, built from the question's own steps ---- */
function offlineHelp(q, i, level) {
  const step = q.steps[i] || {};
  const lines = String(step.body || '').split('\n').map(l => l.trim()).filter(Boolean);
  const law = (window.LAWS || []).find(l => (l.ids || []).includes(Number(q.id)));
  const head = 'الخطوة ' + (i + 1) + ': ' + String(step.title || '').replace(/^الخطوة\s*\d+\s*[:：]\s*/, '');
  if (level === 'hint') {
    return [
      head,
      law ? 'القانون اللي محتاجه هنا: ' + law.name : 'ابدأ من المعطيات اللي في نص السؤال.',
      'شوف المطلوب الأول، وحدد الأرقام اللي هتحطها مكان الرموز. مفيش إجابة هنا.'
    ].join('\n');
  }
  if (level === 'explain') {
    const sym = law ? law.symbols.map(([k, v]) => k + ' = ' + v).join('، ') : '';
    return [head].concat(lines).concat(sym ? ['معنى الرموز: ' + sym] : []).join('\n');
  }
  return [head].concat(lines).join('\n');
}

/* render with white-space: pre-line as plain Arabic text */
function tutorText(res) { return String((res && res.text) || '').trim(); }
