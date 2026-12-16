/*!
 * consent.js — cookie-согласие с буферизацией хитов Яндекс Метрики.
 * Ставится в <head> ДО любых счётчиков. Конфиг подаёт src/components/ConsentScript.tsx.
 *
 * Что делает:
 *   1. До согласия НЕ грузит mc.yandex.ru вообще (ни одного запроса).
 *   2. Копит просмотры и цели в sessionStorage — переживают переходы по страницам.
 *   3. После «Принять» инициализирует Метрику с defer:true и доотправляет
 *      накопленное в исходном порядке, с правильными url/referer/title.
 *      Первый хит уходит с адресом посадочной, поэтому yclid и utm не теряются.
 *   4. Три уровня согласия ложатся на классификацию техн./аналит./функц.
 *
 * Конфиг — window.__consentConfig ДО подключения файла, либо data-атрибуты
 * на самом теге <script>. См. блок CFG ниже.
 *
 * Публичный API:
 *   window.__consent.get()        -> 'necessary' | 'analytics' | 'all' | null
 *   window.__consent.set(level)   -> применить уровень
 *   window.__consent.open()       -> открыть окно настроек повторно
 *   window.__consent.on(fn)       -> подписка на смену уровня
 *   window.__ymGoal(name, params) -> цель (до согласия копится, после — уходит)
 *   window.__ymHit(url, opts)     -> просмотр (для SPA-навигации)
 */
(function (w, d) {
  'use strict';

  if (w.__consent) return;

  var SELF = d.currentScript || (function () {
    var s = d.getElementsByTagName('script');
    return s[s.length - 1];
  })();
  var DA = (SELF && SELF.dataset) || {};
  var USER = w.__consentConfig || {};

  var CFG = {
    counterId: String(USER.counterId || DA.counter || ''),
    policyUrl: USER.policyUrl || DA.policy || '/policy',
    cookieUrl: USER.cookieUrl || DA.cookie || '',
    // 'dataLayer' включает ecommerce на уровне «все». Пусто — не включать.
    ecommerce: USER.ecommerce != null ? USER.ecommerce : 'dataLayer',
    ssr: USER.ssr !== false,
    // Вебвизор — запись действий на экране. По решению 26.08.2026 выключен
    // на всём флоте: под одной кнопкой «Принять» не должно лежать ничего
    // настолько чувствительного. Флаг оставлен на случай точечной надобности.
    // ⚠️ Включаешь на живом сайте — подними version, иначе те, кто уже нажал
    // «Принять», молча получат запись экрана без нового согласия.
    webvisor: USER.webvisor === true,
    // Третий уровень согласия и кнопка «Настроить». Нужен только там, где
    // помимо Метрики есть отдельный сторонний сервис коллтрекинга или
    // онлайн-консультанта. Без него баннер бинарный: «Принять» / «Отклонить».
    behavioral: USER.behavioral === true,
    // Чем описывать третий уровень в окне настроек — текст под конкретный сайт.
    behavioralNote: USER.behavioralNote ||
      'Дополнительные сервисы, помогающие понять, с какого визита пришло обращение.',
    // Слать ли в свой счётчик факт показа баннера и выбор посетителя.
    // Нужно, чтобы считать процент согласий: знаменатель — показы, числитель —
    // нажатия «Принять». Метрика этого не даст: она видит только согласившихся.
    report: USER.report !== false,
    version: Number(USER.version) || 1,
    // Компактная плашка вместо широкой карточки: узкий блок в нижнем углу,
    // короткий текст, кнопки в один ряд — как на Авиасейлс и Озоне. Причина
    // (Костя, 29.08.2026): карточка на 760px по центру экрана перекрывает
    // половину телефона и читается как модалка, которую надо «пройти».
    // По флоту пока opt-in: включаем сайт за сайтом, а не одним движением.
    compact: USER.compact === true,
    // Текст баннера. Пусто — юридическая формулировка по умолчанию.
    // Плейсхолдер {links} подставляет ссылки на политики.
    text: USER.text || '',
    // Подписи кнопок — чтобы тон правился под сайт, а не в общем файле.
    acceptLabel: USER.acceptLabel || 'Принять',
    rejectLabel: USER.rejectLabel || 'Отклонить'
  };

  var K_CONSENT = 'consent.v' + CFG.version;
  var K_QUEUE = 'consent.q';
  var MAX_Q = 40;

  /* ---------- хранилище (не падаем в приватном режиме) ---------- */

  function ls(op, key, val) {
    try {
      if (op === 'get') return w.localStorage.getItem(key);
      if (op === 'set') return w.localStorage.setItem(key, val);
      return w.localStorage.removeItem(key);
    } catch (e) { return null; }
  }
  function ss(op, key, val) {
    try {
      if (op === 'get') return w.sessionStorage.getItem(key);
      if (op === 'set') return w.sessionStorage.setItem(key, val);
      return w.sessionStorage.removeItem(key);
    } catch (e) { return null; }
  }

  var memQ = null; // фолбэк, когда sessionStorage недоступен

  function readQ() {
    if (memQ) return memQ;
    try { return JSON.parse(ss('get', K_QUEUE) || '[]'); } catch (e) { return []; }
  }
  function writeQ(q) {
    if (q.length > MAX_Q) q = q.slice(q.length - MAX_Q);
    try { ss('set', K_QUEUE, JSON.stringify(q)); memQ = null; }
    catch (e) { memQ = q; }
  }
  function clearQ() { ss('del', K_QUEUE); memQ = null; }

  function getLevel() {
    try {
      var raw = ls('get', K_CONSENT);
      if (!raw) return null;
      var v = JSON.parse(raw);
      return v && v.level ? v.level : null;
    } catch (e) { return null; }
  }

  /* ---------- отчёт о выборе в свой счётчик ---------- */

  // Umami грузится с defer и может быть ещё не готов в момент показа баннера.
  // Ждём его недолго, потом сдаёмся — терять сам баннер из-за счётчика нельзя.
  function report(name) {
    if (!CFG.report) return;
    var tries = 0;
    (function attempt() {
      var u = w.umami;
      if (u && typeof u.track === 'function') { try { u.track(name); } catch (e) {} return; }
      if (++tries > 40) return;
      w.setTimeout(attempt, 250);
    })();
  }

  /* ---------- очередь ---------- */

  function push(entry) {
    var q = readQ();
    q.push(entry);
    writeQ(q);
  }

  function hit(url, opts) {
    opts = opts || {};
    var e = {
      t: 'hit',
      u: url || w.location.href,
      r: opts.referer != null ? opts.referer : d.referrer,
      ti: opts.title != null ? opts.title : d.title,
      p: opts.params || null
    };
    if (started) return send(e);
    push(e);
  }

  function goal(name, params) {
    if (!name) return;
    var e = { t: 'goal', n: name, p: params || null };
    if (started) return send(e);
    push(e);
  }

  function send(e) {
    if (!w.ym || !CFG.counterId) return;
    var id = Number(CFG.counterId);
    if (e.t === 'hit') {
      w.ym(id, 'hit', e.u, { referer: e.r, title: e.ti, params: e.p || undefined });
    } else {
      w.ym(id, 'reachGoal', e.n, e.p || undefined);
    }
  }

  /* ---------- запуск Метрики ---------- */

  var started = false;

  var PARAMS = {
    analytics: function () {
      return {
        ssr: CFG.ssr,
        defer: true,          // авто-хит гасим, шлём накопленное сами
        webvisor: false,
        clickmap: false,
        trackLinks: false,
        accurateTrackBounce: true
      };
    },
    all: function () {
      var p = {
        ssr: CFG.ssr,
        defer: true,
        webvisor: CFG.webvisor,
        clickmap: true,
        trackLinks: true,
        accurateTrackBounce: true
      };
      if (CFG.ecommerce) { w.dataLayer = w.dataLayer || []; p.ecommerce = CFG.ecommerce; }
      return p;
    }
  };

  // Локальная копия сайта (npm run dev/start, проверки браузером) — не визит: боевой счётчик
  // на ней не грузим. 06.10.2026 localhost одной сессии дал Метрике detalmet.ru 1169 визитов за час.
  function localCopy() {
    var h = w.location.hostname;
    return h === 'localhost' || h === '::1' || h === '[::1]' || /^127\./.test(h) ||
      /^(10|192\.168)\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /\.(local|localhost|test)$/.test(h);
  }

  function start(level) {
    if (started || !CFG.counterId || localCopy()) return;
    if (level !== 'analytics' && level !== 'all') return;
    started = true;

    var id = Number(CFG.counterId);
    var src = 'https://mc.yandex.ru/metrika/tag.js?id=' + CFG.counterId;

    // стандартная обёртка Яндекса
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < e.scripts.length; j++) { if (e.scripts[j].src === r) return; }
      k = e.createElement(t); a = e.getElementsByTagName(t)[0];
      k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(w, d, 'script', src, 'ym');

    w.ym(id, 'init', PARAMS[level]());
    w.__ymId = id; // совместимость с уже написанными хелперами целей

    var q = readQ();
    clearQ();
    for (var n = 0; n < q.length; n++) send(q[n]);

    // Текущая страница уже могла лечь в очередь при загрузке. Сверяемся с
    // ПОСЛЕДНИМ ХИТОМ, а не с последней записью вообще: если после хита успела
    // накопиться цель, наивная проверка давала второй просмотр той же страницы.
    var lastHit = null;
    for (var h = q.length - 1; h >= 0; h--) { if (q[h].t === 'hit') { lastHit = q[h]; break; } }
    if (!lastHit || lastHit.u !== w.location.href) {
      send({ t: 'hit', u: w.location.href, r: d.referrer, ti: d.title, p: null });
    }
  }

  /* ---------- применение уровня ---------- */

  var subs = [];

  function apply(level, persist) {
    if (persist !== false) {
      ls('set', K_CONSENT, JSON.stringify({ level: level, ts: Date.now(), v: CFG.version }));
    }
    if (persist !== false) {
      report(level === 'all' ? 'consent_accept'
           : level === 'analytics' ? 'consent_partial'
           : 'consent_reject');
    }
    if (level === 'necessary') clearQ();
    else start(level);
    for (var i = 0; i < subs.length; i++) { try { subs[i](level); } catch (e) {} }
  }

  /* ---------- интерфейс ---------- */

  var CSS = [
    '.ycb{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;',
    'max-width:760px;margin:0 auto;background:#fff;color:#12161c;',
    'border:1px solid rgba(0,0,0,.12);border-radius:14px;',
    'box-shadow:0 12px 40px rgba(0,0,0,.18);padding:16px 18px;',
    'font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}',
    '.ycb p{margin:0 0 12px}',
    '.ycb a{color:inherit;text-decoration:underline}',
    '.ycb-row{display:flex;flex-wrap:wrap;gap:8px}',
    '.ycb button{font:inherit;font-weight:600;cursor:pointer;border-radius:9px;',
    'padding:9px 16px;border:1px solid transparent;line-height:1.2}',
    '.ycb-primary{background:#12161c;color:#fff}',
    '.ycb-ghost{background:transparent;color:#12161c;border-color:rgba(0,0,0,.22)}',
    '.ycb-link{background:none;border:none;text-decoration:underline;padding:9px 4px}',
    '.ycb-opts{margin:0 0 12px;padding:12px;border-radius:10px;background:rgba(0,0,0,.04)}',
    '.ycb-opt{display:flex;gap:10px;align-items:flex-start;margin-bottom:10px}',
    '.ycb-opt:last-child{margin-bottom:0}',
    '.ycb-opt small{display:block;opacity:.7}',
    '@media(prefers-color-scheme:dark){.ycb{background:#151a21;color:#eef2f7;',
    'border-color:rgba(255,255,255,.14)}.ycb-primary{background:#eef2f7;color:#12161c}',
    '.ycb-ghost{color:#eef2f7;border-color:rgba(255,255,255,.28)}',
    '.ycb-opts{background:rgba(255,255,255,.06)}}',
    '@media(max-width:520px){.ycb-row{flex-direction:column}.ycb button{width:100%}}',

    /* --- компактная плашка (CFG.compact) --- */
    /* Прижата к левому нижнему углу: справа внизу почти на всех наших сайтах
       живёт кнопка «Наверх», а по центру — контент. */
    '.ycb--compact{left:16px;right:auto;bottom:16px;margin:0;max-width:400px;',
    'padding:14px 16px;border-radius:16px;box-shadow:0 10px 32px rgba(15,23,42,.16);',
    'animation:ycb-in .28s cubic-bezier(.16,1,.3,1) both}',
    '@keyframes ycb-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}',
    '.ycb--compact p{margin:0 0 10px;font-size:13px;line-height:1.45}',
    '.ycb--compact .ycb-row{gap:6px}',
    '.ycb--compact button{padding:8px 14px;border-radius:10px}',
    '.ycb--compact .ycb-link{padding:8px 4px;font-weight:500;opacity:.75}',
    '.ycb--compact .ycb-opts{padding:10px;margin-bottom:10px}',
    /* Раскрытые настройки шире: три строки с чекбоксами в 400px не живут. */
    '.ycb--compact.ycb--open{max-width:440px}',
    /* На телефоне — во всю ширину, но кнопки остаются в строку (иначе
       вертикальный столбик снова вырастает в полэкрана). */
    '@media(max-width:520px){.ycb--compact{left:10px;right:10px;max-width:none;',
    'bottom:calc(10px + env(safe-area-inset-bottom,0px))}',
    '.ycb--compact .ycb-row{flex-direction:row}.ycb--compact button{width:auto}}',
    /* На узких экранах (360px и уже) три кнопки в стандартных отступах
       не влезают в строку и переносятся — плашка вырастает на треть экрана.
       Поджимаем горизонтальные поля, вертикальные и зону нажатия не трогаем. */
    '@media(max-width:400px){.ycb--compact{padding:13px 14px}',
    '.ycb--compact .ycb-row{gap:5px}',
    '.ycb--compact button{padding:8px 8px;font-size:12.5px}',
    '.ycb--compact .ycb-link{padding:8px 0}}',
    '@media(prefers-reduced-motion:reduce){.ycb--compact{animation:none}}'
  ].join('');

  var box = null;

  function links() {
    // Компактной плашке длинное «Политике в отношении обработки персональных
    // данных» ломает всю компоновку — там короткие подписи, ведут туда же.
    var pdn = CFG.compact
      ? 'Политике конфиденциальности'
      : 'Политике в отношении обработки персональных данных';
    var s = '<a href="' + CFG.policyUrl + '">' + pdn + '</a>';
    return CFG.cookieUrl
      ? s + ' и <a href="' + CFG.cookieUrl + '">Политике cookie</a>'
      : s;
  }

  // Высота плашки в CSS-переменной на <html>. Нужна сайтам, у которых внизу
  // свои липкие элементы (кнопка «Наверх», мобильная панель с CTA): они
  // приподнимаются на --ycb-h, пока баннер висит, и возвращаются после выбора.
  function offset() {
    try {
      var h = box ? box.getBoundingClientRect().height : 0;
      d.documentElement.style.setProperty(
        '--ycb-h', h ? (Math.ceil(h) + 12) + 'px' : '0px');
    } catch (e) {}
  }

  function render(expanded) {
    close();
    var style = d.getElementById('ycb-style');
    if (!style) {
      style = d.createElement('style');
      style.id = 'ycb-style';
      style.appendChild(d.createTextNode(CSS));
      d.head.appendChild(style);
    }

    box = d.createElement('div');
    box.className = 'ycb' + (CFG.compact ? ' ycb--compact' : '') +
      (CFG.compact && expanded ? ' ycb--open' : '');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-live', 'polite');
    box.setAttribute('aria-label', 'Использование cookie');

    var body = CFG.text ||
      ('Этот сайт использует cookie-файлы и метрические программы для работы сайта ' +
       'и аналитики. Аналитические cookies применяются только с Вашего согласия. ' +
       'Вы можете запретить обработку cookies в настройках браузера. Нажимая ' +
       '«' + CFG.acceptLabel + '», Вы соглашаетесь на использование аналитических ' +
       'cookies и обработку связанных с ними данных. Подробнее — в {links}.' +
       (CFG.behavioral
         ? ' Сторонние сервисы учёта обращений подключаются отдельно — в «Настроить».'
         : ''));

    var html = '<p>' + body.replace('{links}', links()) + '</p>';

    if (expanded) {
      html +=
        '<div class="ycb-opts">' +
        '<div class="ycb-opt"><input type="checkbox" checked disabled id="ycb-nec">' +
        '<label for="ycb-nec"><b>Технические</b><small>Нужны для работы сайта: сессия, ' +
        'защита форм, сохранение выбора. Отключить нельзя.</small></label></div>' +
        '<div class="ycb-opt"><input type="checkbox" id="ycb-ana"><label for="ycb-ana">' +
        '<b>Аналитические</b><small>Яндекс Метрика: посещаемость, источники ' +
        'переходов, карта кликов и достижения целей. Записи экрана нет.' +
        '</small></label></div>' +
        '<div class="ycb-opt"><input type="checkbox" id="ycb-all"><label for="ycb-all">' +
        '<b>Поведенческие</b><small>' + CFG.behavioralNote + '</small></label></div>' +
        '</div>' +
        '<div class="ycb-row">' +
        '<button type="button" class="ycb-primary" data-a="save">Сохранить выбор</button>' +
        '<button type="button" class="ycb-ghost" data-a="necessary">Только технические</button>' +
        '</div>';
    } else {
      html +=
        '<div class="ycb-row">' +
        '<button type="button" class="ycb-primary" data-a="all">' +
        CFG.acceptLabel + '</button>' +
        '<button type="button" class="ycb-ghost" data-a="necessary">' +
        CFG.rejectLabel + '</button>' +
        // «Настроить» есть только там, где под согласием лежит больше одной
        // категории. Без поведенческого уровня выбирать не из чего, и лишняя
        // кнопка только утяжеляет баннер.
        (CFG.behavioral
          ? '<button type="button" class="ycb-link" data-a="settings">Настроить</button>'
          : '') +
        '</div>';
    }

    box.innerHTML = html;
    d.body.appendChild(box);
    offset();
    w.addEventListener('resize', offset);
    if (!expanded) report('consent_shown');

    box.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('button[data-a]') : null;
      if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'settings') return render(true);
      if (a === 'save') {
        var all = d.getElementById('ycb-all').checked;
        var ana = d.getElementById('ycb-ana').checked;
        close();
        return apply(all ? 'all' : ana ? 'analytics' : 'necessary');
      }
      close();
      apply(a);
    });

    // «Поведенческие» без «Аналитических» не бывает
    var cbAll = d.getElementById('ycb-all');
    if (cbAll) cbAll.addEventListener('change', function () {
      if (cbAll.checked) d.getElementById('ycb-ana').checked = true;
    });
  }

  function close() {
    if (box && box.parentNode) box.parentNode.removeChild(box);
    box = null;
    w.removeEventListener('resize', offset);
    offset();
  }

  /* ---------- инициализация ---------- */

  w.__consent = {
    get: getLevel,
    set: function (l) { close(); apply(l); },
    open: function () { render(CFG.behavioral); },
    on: function (fn) { if (typeof fn === 'function') subs.push(fn); }
  };
  w.__ymGoal = goal;
  w.__ymHit = hit;

  var level = getLevel();

  // До первого выбора просмотр можно временно держать в очереди, чтобы после
  // согласия не потерять посадочный url. После явного отказа повторно не
  // показываем баннер и не накапливаем будущие просмотры без согласия.
  if (level === 'analytics' || level === 'all') {
    start(level);
  } else if (level === 'necessary') {
    clearQ();
  } else {
    hit();
    if (d.readyState === 'loading') {
      d.addEventListener('DOMContentLoaded', function () { render(false); });
    } else {
      render(false);
    }
  }
})(window, document);
