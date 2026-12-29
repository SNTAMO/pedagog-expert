const CAMPAIGN_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ysclid'] as const;

/** Сохраняем метки при переходе с посадочной страницы к форме в той же вкладке. */
export function captureLeadParams() {
  try {
    const query = new URLSearchParams(window.location.search);
    for (const field of CAMPAIGN_FIELDS) {
      const current = query.get(field);
      if (current) sessionStorage.setItem(`pedagog_lead_${field}`, current);
    }
  } catch { /* приватный режим может запрещать sessionStorage */ }
}

// Suppress automatic prompts only. Never persist contact details or quiz answers.
const quietKey = 'pedagog.quiz.next';
let quietUntil = 0;

export function quizIsQuiet() {
  try {
    if (sessionStorage.getItem('lead_sent') === '1') return true;
    const stamp = Number(localStorage.getItem(quietKey));
    if (Number.isFinite(stamp)) quietUntil = Math.max(stamp, quietUntil);
  } catch { /* fallback for this tab */ }
  return Date.now() < quietUntil;
}

export function pauseQuiz(days: 7 | 30) {
  quizIsQuiet();
  quietUntil = Math.max(quietUntil, Date.now() + days * 86400000);
  try { localStorage.setItem(quietKey, String(quietUntil)); } catch { /* tab only */ }
}

export function markLeadSent() {
  pauseQuiz(30);
  try { sessionStorage.setItem('lead_sent', '1'); } catch { /* storage may be blocked */ }
}

/** Поля текущей страницы и явно заполненные скрытые поля формы. */
export function leadContext(form: FormData) {
  const query = new URLSearchParams(window.location.search);
  const field = (name: string) => {
    const direct = form.get(name);
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
    const current = query.get(name);
    if (current) return current;
    if (CAMPAIGN_FIELDS.some((campaign) => campaign === name)) {
      try { return sessionStorage.getItem(`pedagog_lead_${name}`) || ''; } catch { /* private mode */ }
    }
    return '';
  };

  return {
    from: window.location.href,
    utm_source: field('utm_source'),
    utm_medium: field('utm_medium'),
    utm_campaign: field('utm_campaign'),
    utm_content: field('utm_content'),
    utm_term: field('utm_term'),
    ysclid: field('ysclid'),
    roistat_visit: field('roistat_visit'),
    roistat_source: field('roistat_source'),
  };
}
