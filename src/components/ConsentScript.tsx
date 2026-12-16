/**
 * Cookie-плашка и отложенная Яндекс.Метрика.
 *
 * Метрика НЕ загружается до нажатия «Принять»: до согласия к mc.yandex.ru не
 * уходит ни одного запроса, включая сам tag.js — его загрузка уже передаёт
 * Яндексу IP, User-Agent и Referer. Просмотры и цели копятся и доотправляются
 * после согласия, поэтому первый хит уходит с адресом посадочной страницы и
 * метки перехода не теряются.
 *
 * ⚠️ noscript-пикселя здесь намеренно нет: картинка mc.yandex.ru/watch/ID
 * срабатывает вообще без согласия, и ровно её ищет проверяющий.
 *
 * ⚠️ Обычные теги <script>, а не next/script со strategy="beforeInteractive".
 * Причина не в стиле: со strategy тег в отдаваемом HTML не появлялся, и
 * приёмка честно сообщала «на главной нет маркера consent» — то есть машинно
 * плашки на сайте не было. Здесь скрипт виден прямо в разметке.
 *
 * Контейнер #consent-root рисуется всегда, даже без счётчика: это точка
 * монтирования плашки и её машинный маркер. Сам consent.js подключается
 * только когда счётчик задан — просить согласие на аналитику, которой нет,
 * незачем.
 */
export default function ConsentScript({ metrikaId }: { metrikaId?: string }) {
  const id = (metrikaId || '').trim();
  const config = { __html: `window.__consentConfig=${JSON.stringify({
    counterId: id,
    policyUrl: '/politika',
    ssr: true,
  })};` };

  return (
    <>
      <div id="consent-root" data-consent-counter={id ? 'on' : 'off'} />
      <script id="consent-config" dangerouslySetInnerHTML={config} />
      {id ? <script id="consent" src="/consent.js" defer /> : null}
    </>
  );
}
