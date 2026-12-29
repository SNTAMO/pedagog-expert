export type MeterConfig = {
  mode: 'preview' | 'live';
  counter: number;
  domain: string;
  phone: string;
  email: string;
};

type Goal = 'phone_click' | 'email_click' | 'form_open';
type Command = ['init', Record<string, boolean | string>]
  | ['hit', string, { referer: string }] | ['reachGoal', Goal] | ['destruct'];
type Yandex = ((id: number, ...args: Command) => void) & { a?: [number, ...Command][]; l?: number };
let pending: Yandex | undefined;

declare global {
  interface Window { ym?: Yandex }
}

// Called only after opt-in. No pixels, external requests or pre-consent queue.
function transport({ mode, domain, counter }: MeterConfig) {
  if (mode === 'preview') {
    return (...args: Command) => {
      window.dispatchEvent(new CustomEvent('pedagog:metric-preview', { detail: [counter, ...args] }));
    };
  }
  if (mode !== 'live' || location.origin !== 'https://' + domain) return null;
  if (!window.ym) {
    const queue: Yandex = (id, ...args) => { (queue.a ||= []).push([id, ...args]); };
    pending = queue;
    queue.l = Date.now();
    window.ym = queue;
    const script = document.createElement('script');
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter;
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.onload = () => { pending = undefined; };
    script.onerror = () => {
      pending = undefined;
      if (window.ym === queue) delete window.ym;
      script.remove();
    };
    document.head.appendChild(script);
  }
  return (...args: Command) => {
    try {
      // Withdrawal while the tag is still downloading cancels even the queued init.
      if (args[0] === 'destruct' && window.ym === pending && pending?.a) pending.a.length = 0;
      else window.ym?.(counter, ...args);
    } catch { /* A blocked analytics script must not break navigation or contact links. */ }
  };
}

function publicPath() {
  const path = location.pathname;
  if (path === '/') return path;
  // Never copy search text, contact details, arbitrary paths, previews or fragments.
  if (!/^\/(?:programmy|povyshenie-kvalifikacii|perepodgotovka|blog|kontakty|o-proekte|dokumenty|kak-prohodit-obuchenie|politika|soglasie)(?:\/[a-z0-9-]+)*$/.test(path)
    || /\d{7}/.test(path)) return '';
  return path;
}

export function startMeter(config: MeterConfig) {
  const send = transport(config);
  if (!send) return;
  const origin = 'https://' + config.domain;
  let previous = '';
  send('init', {
    defer: true, ssr: true, sendTitle: false, webvisor: false,
    ecommerce: false, clickmap: false, trackLinks: false, accurateTrackBounce: false,
    url: origin + (publicPath() || '/'), referrer: '',
  });

  function view() {
    const path = publicPath();
    if (!path || path === previous) return;
    send?.('hit', origin + path, { referer: previous ? origin + previous : '' });
    previous = path;
  }

  function onClick(event: MouseEvent) {
    if (!(event.target instanceof Element) || !publicPath()) return;
    const link = event.target.closest('a');
    if (link?.protocol === 'tel:' && link.pathname === config.phone) {
      send?.('reachGoal', 'phone_click');
    } else if (link?.protocol === 'mailto:' && link.pathname === config.email) {
      send?.('reachGoal', 'email_click');
    } else if (event.target.closest('[data-quiz-start]') && document.querySelector('#course-quiz[open]')) {
      send?.('reachGoal', 'form_open');
    } else if (event.target.closest('[data-inquiry-trigger]') && document.querySelector('#inquiry-dialog[open]')) {
      send?.('reachGoal', 'form_open');
    }
    // Local validation and a page visit never mean a lead reached the CRM.
  }

  document.addEventListener('click', onClick);
  return {
    view,
    stop() {
      document.removeEventListener('click', onClick);
      send('destruct');
    },
  };
}
