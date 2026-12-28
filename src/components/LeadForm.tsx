'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { preset as getPreset } from '@/lib/lead-presets';
import { captureLeadParams, leadContext } from '@/lib/lead-browser';
import { usePhoneMask } from './usePhoneMask';

/**
 * Форма заявки для коммерческих блоков и блога. Различия между её размещениями
 * задаются пресетом (src/lib/lead-presets.ts).
 *
 * Что здесь обязательно и почему:
 *  · `source` приходит пропсом или из пресета, но не пишется внутри компонента;
 *  · `formStartedAt` — момент отрисовки; сервер по нему помечает мгновенные
 *    отправки флагом, а НЕ отклоняет их: у живого человека с автозаполнением
 *    заявка улетает за секунду, и терять её нельзя;
 *  · ловушка `website` прячется стилями и tabindex="-1", а не атрибутом hidden
 *    и не type="hidden" — такие поля боты пропускают;
 *  · две РАЗНЫЕ галочки, ни одна не отмечена заранее. Согласие на обработку
 *    данных обязательное, на рекламу — нет, и объединять их в одну нельзя;
 *  · id полей — через useId(): на странице статьи форма стоит дважды
 *    (врезка в тексте и финальная), а два `id="lead-name"` на одной странице
 *    ломают связь label ↔ поле и валидность HTML.
 *
 * `variant`:
 *  · 'card'   — самостоятельный блок с рамкой (внизу страницы, в блоке);
 *  · 'inline' — врезка в тексте статьи: без рамки, поверхность даёт обёртка
 *    (InlineCta), поля в одну строку на широком экране.
 */

interface Props {
  /** Имя пресета из src/lib/lead-presets.ts. */
  presetName?: string;
  /** Метка точки захвата. Перебивает значение из пресета. */
  source?: string;
  title?: string;
  className?: string;
  variant?: 'card' | 'inline';
}

type State = 'idle' | 'sending' | 'error';

export default function LeadForm({ presetName = 'default', source, title, className = '', variant = 'card' }: Props) {
  const p = getPreset(String(presetName));
  const router = useRouter();
  const uid = useId();
  const id = (name: string) => `${uid}${name}`;
  const inline = variant === 'inline';
  const startedAt = useRef<number>(0);
  const phone = usePhoneMask();
  const [state, setState] = useState<State>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [common, setCommon] = useState('');

  // Момент отрисовки ставим уже в браузере: на сервере он был бы моментом
  // сборки страницы, и «время заполнения» считалось бы неделями.
  useEffect(() => {
    startedAt.current = Date.now();
    captureLeadParams();
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setCommon('');
    setState('sending');

    const form = new FormData(e.currentTarget);
    const payload = {
      name: String(form.get('name') || ''),
      phone: String(form.get('phone') || ''),
      message: String(form.get('message') || ''),
      source: source || p.source,
      preset: String(presetName),
      ts: startedAt.current,
      formStartedAt: startedAt.current,
      website: String(form.get('website') || ''),
      consent: form.get('consent') === 'on',
      consentMarketing: form.get('consentMarketing') === 'on',
      ...leadContext(form),
    };

    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        // Страница благодарности, а не сообщение на месте формы: на ней стоит
        // вторая цель аналитики и отдаётся то, что обещали.
        try {
          sessionStorage.setItem('lead_sent', '1');
        } catch {
          // приватный режим запрещает запись — заявке это мешать не должно
        }
        router.push('/spasibo');
        return;
      }
      if (data.errors) {
        setErrors(data.errors as Record<string, string>);
        setState('error');
        return;
      }
      setCommon(
        String(data.error || 'Заявку не приняли. Позвоните нам, пожалуйста — контакты в подвале.'),
      );
      setState('error');
    } catch {
      setCommon('Не дошло до сервера. Проверьте связь или позвоните нам — контакты в подвале.');
      setState('error');
    }
  }

  const field = 'mt-1 block w-full min-h-12 rounded-field border border-rule bg-surface px-4 py-3 text-ink outline-none transition-colors placeholder:text-muted focus:border-accent';
  const label = 'block font-display text-[0.9rem] font-semibold text-ink';
  const shell = inline
    ? 'relative'
    : 'relative rounded-card border border-rule bg-surface p-6 sm:p-8';

  return (
    <form onSubmit={onSubmit} noValidate className={`${shell} ${className}`}>
      <p className={`font-display font-semibold ${inline ? 'text-[1.15rem]' : 'text-[1.25rem]'}`}>{title || p.title}</p>
      {p.lead ? <p className="mt-2 text-[0.95rem] text-ink-soft">{p.lead}</p> : null}

      <div className={`mt-5 grid gap-4 ${inline ? 'sm:grid-cols-[1fr_1fr_auto] sm:items-end' : 'sm:grid-cols-2'}`}>
        <div>
          <label className={label} htmlFor={id('name')}>
            Имя
          </label>
          <input
            id={id('name')}
            name="name"
            type="text"
            autoComplete="name"
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? id('name-error') : undefined}
            className={field}
          />
          {errors.name ? (
            <p id={id('name-error')} className="mt-1 text-[0.85rem] text-accent">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label className={label} htmlFor={id('phone')}>
            Телефон
          </label>
          <input
            id={id('phone')}
            name="phone"
            ref={phone}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+7 (___) ___-__-__"
            required
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? id('phone-error') : undefined}
            className={field}
          />
          {errors.phone ? (
            <p id={id('phone-error')} className="mt-1 text-[0.85rem] text-accent">
              {errors.phone}
            </p>
          ) : null}
        </div>

        {inline ? (
          <button
            type="submit"
            disabled={state === 'sending'}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-button bg-accent px-6 py-3 font-display text-[1rem] font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {state === 'sending' ? 'Отправляем…' : p.button}
          </button>
        ) : null}
      </div>

      {p.message ? (
        <div className="mt-4">
          <label className={label} htmlFor={id('message')}>
            Что нужно сделать <span className="font-normal text-muted">— необязательно</span>
          </label>
          <textarea id={id('message')} name="message" rows={3} className={field} />
        </div>
      ) : null}

      {/* Ловушка для ботов. Человек её не видит и не заполняет: прячем стилями
          и убираем из обхода табом, а не атрибутом hidden. */}
      <div aria-hidden className="absolute left-[-9999px] h-px w-px overflow-hidden">
        <label htmlFor={id('website')}>Не заполняйте это поле</label>
        <input id={id('website')} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div className="mt-6 space-y-3">
        <label className="flex cursor-pointer items-start gap-3 text-[0.88rem] leading-relaxed text-ink-soft">
          <input
            type="checkbox"
            name="consent"
            required
            aria-invalid={Boolean(errors.consent)}
            className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
          />
          <span>
            Согласен на обработку персональных данных на условиях{' '}
            <Link href="/soglasie" className="underline underline-offset-2 hover:text-accent">
              согласия
            </Link>{' '}
            и{' '}
            <Link href="/politika" className="underline underline-offset-2 hover:text-accent">
              политики обработки
            </Link>
            .
          </span>
        </label>
        {errors.consent ? <p className="text-[0.85rem] text-accent">{errors.consent}</p> : null}

        {/* Вторая галочка отдельная и необязательная: реклама не может быть
            условием оказания услуги, а одна галочка на два согласия — нарушение. */}
        <label className="flex cursor-pointer items-start gap-3 text-[0.88rem] leading-relaxed text-muted">
          <input type="checkbox" name="consentMarketing" className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]" />
          <span>Можно присылать новости и предложения. Необязательно — на ответ по заявке не влияет.</span>
        </label>
      </div>

      {common ? (
        <p role="alert" className="mt-5 rounded-field border border-accent bg-accent-soft px-4 py-3 text-[0.9rem] text-ink">
          {common}
        </p>
      ) : null}

      {inline ? null : (
        <button
          type="submit"
          disabled={state === 'sending'}
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-button bg-accent px-6 py-3 font-display text-[1.02rem] font-semibold text-accent-ink transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {state === 'sending' ? 'Отправляем…' : p.button}
        </button>
      )}

      <p className="mt-3 text-[0.85rem] text-muted">{p.note}</p>
    </form>
  );
}
