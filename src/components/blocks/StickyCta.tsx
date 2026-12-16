'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Липкая кнопка на телефоне. Порт блока `#sticky-cta` эталона пакета.
 *
 * Три правила из эталона, каждое из которых ломается тихо:
 *  · панель ГАСНЕТ, когда финальная форма попала в экран. Дублировать призыв
 *    рядом с самим призывом — значит закрывать панелью ровно то, ради чего
 *    человек долистал;
 *  · в панели ОДНА кнопка. Две кнопки в нижней фиксированной панели на
 *    телефоне — прямой пункт стоп-листа;
 *  · только телефон. На десктопе места хватает, и липкая полоса там просто
 *    отъедает экран.
 *
 * Контент панель не перекрывает: под страницей стоит распорка ровно её высоты,
 * поэтому подвал и конец текста остаются доступными.
 *
 * Без JS (и до гидратации) панель не показывается — это осознанно: элемент,
 * который нельзя скрыть по появлению формы, хуже его отсутствия.
 */
export default function StickyCta({
  text,
  cta,
  href = '#zayavka',
  /** За появлением какого блока следим, чтобы погаснуть. */
  hideNear = 'zayavka',
}: {
  text?: string;
  cta: string;
  href?: string;
  hideNear?: string;
}) {
  const [visible, setVisible] = useState(false);
  const armed = useRef(false);

  useEffect(() => {
    const target = document.getElementById(hideNear);

    // Показываем не сразу: пока человек в первом экране, у него уже есть
    // главная кнопка, и панель поверх неё — это два одинаковых призыва.
    const onScroll = () => {
      if (window.scrollY > window.innerHeight * 0.6) armed.current = true;
      if (!armed.current) return;
      setVisible((prev) => (formVisible.current ? false : prev || true));
    };

    const formVisible = { current: false };
    let observer: IntersectionObserver | undefined;
    if (target && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          formVisible.current = entries.some((e) => e.isIntersecting);
          if (formVisible.current) setVisible(false);
          else if (armed.current) setVisible(true);
        },
        { rootMargin: '0px 0px -20% 0px' },
      );
      observer.observe(target);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer?.disconnect();
    };
  }, [hideNear]);

  return (
    <>
      {/* Распорка: панель фиксированная, и без неё она накрывала бы конец страницы. */}
      <div aria-hidden className={visible ? 'h-20 md:hidden' : 'hidden'} />
      <div
        hidden={!visible}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-bg/95 px-4 py-3 shadow-sticky backdrop-blur-sm md:hidden"
      >
        <div className="flex items-center gap-4">
          {text ? <span className="min-w-0 flex-1 text-[0.9rem] text-ink-soft">{text}</span> : null}
          <a
            href={href}
            data-goal="sticky_cta"
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-button bg-accent px-5 font-display text-[0.95rem] font-semibold text-accent-ink"
          >
            {cta}
          </a>
        </div>
      </div>
    </>
  );
}
