'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Закрывает раскрывающиеся меню `<details data-dismiss>`: тап или клик мимо, Esc, переход
 * по ссылке.
 *
 * Сам `<details>` так не умеет: открытое мобильное меню висело поверх страницы, пока
 * человек не попадал ровно в кнопку «Меню», а после перехода по пункту оставалось открытым
 * и на новой странице — шапка в Next.js при переходе не перерисовывается. Владелец видел
 * это на каждом развёрнутом заводе (06.10.2026).
 *
 * Меню остаётся на `<details>`: без JS оно по-прежнему открывается и закрывается кнопкой,
 * здесь только досборка поведения. Атрибут `data-dismiss` — явное согласие: раскрывашки
 * «Частых вопросов» тоже `<details>`, их закрывать тапом мимо нельзя.
 */
export default function DismissDetails() {
  const pathname = usePathname();

  useEffect(() => {
    document.querySelectorAll<HTMLDetailsElement>('details[data-dismiss][open]').forEach((d) => (d.open = false));
  }, [pathname]);

  useEffect(() => {
    const opened = () => [...document.querySelectorAll<HTMLDetailsElement>('details[data-dismiss][open]')];
    const onPointerDown = (e: PointerEvent) => {
      for (const d of opened()) if (!d.contains(e.target as Node)) d.open = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      for (const d of opened()) {
        d.open = false;
        d.querySelector('summary')?.focus();
      }
    };
    // ссылка на якорь той же страницы (#zayavka) адрес не меняет — закрываем по самому нажатию
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a');
      const d = link?.closest<HTMLDetailsElement>('details[data-dismiss]');
      if (d) d.open = false;
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onClick);
    };
  }, []);

  return null;
}
