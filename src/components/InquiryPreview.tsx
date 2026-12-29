'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import PedIcon from './PedIcon';
import { captureLeadParams, leadContext, markLeadSent } from '@/lib/lead-browser';
import styles from './InquiryPreview.module.css';
import { usePhoneMask } from './usePhoneMask';

export type Inquiry =
  | { kind: 'home' | 'catalog' }
  | { kind: 'direction' | 'article'; topic: string }
  | { kind: 'program'; topic: string; details: string };

const prompts = {
  home: {
    title: 'Получите консультацию',
    text: 'Расскажите о своём образовании и о том, где хотите работать. Поможем выбрать вид обучения и сравнить программы.',
    action: 'Получить консультацию',
  },
  catalog: {
    title: 'Поможем выбрать программу',
    text: 'Если подходят сразу несколько курсов, сравним учебные планы, количество часов и итоговые документы.',
    action: 'Подобрать программу',
  },
  direction: {
    title: 'Консультация по направлению',
    text: 'Сравним программы и уточним, какое образование нужно для поступления.',
    action: 'Получить консультацию',
  },
  program: {
    title: 'Заявка на обучение',
    text: 'Уточним условия поступления и расскажем, какие документы подготовить.',
    action: 'Подать заявку',
  },
  article: {
    title: 'Подберём обучение по теме статьи',
    text: 'Обсудим вашу задачу и подскажем, в каких программах разбирают эту тему.',
    action: 'Подобрать программу',
  },
};
const homePicker = {
  title: 'Подобрать программу',
  text: 'Уточним по телефону, чему вы хотите научиться, и предложим подходящие программы.',
  action: 'Подобрать программу',
};

const dialogId = 'inquiry-dialog';

export function InquiryTrigger({ label, variant = 'link' }: {
  label: string; variant?: 'hero' | 'link' | 'program' | 'bar';
}) {
  const classes = {
    hero: 'ped-button ' + styles.hero,
    link: 'ped-button ' + styles.link,
    program: 'ped-button ped-hero-application',
    bar: 'ped-button',
  };
  return (
    <button type="button" className={classes[variant]} aria-haspopup="dialog" aria-controls={dialogId}
      data-inquiry-trigger={variant}
      onClick={() => document.querySelector<HTMLDialogElement>('#' + dialogId)?.showModal()}>
      {variant !== 'program' && <PedIcon name="chat" size={21} />}
      {label}
    </button>
  );
}

function InquiryFields({ action, prefix, contactPhone, request }: { action: string; prefix: string; contactPhone: string; request: Inquiry }) {
  const router = useRouter();
  const [errors, setErrors] = useState({ phone: false, consent: false });
  const [sending, setSending] = useState(false);
  const [common, setCommon] = useState('');
  const phone = usePhoneMask();
  const consent = useRef<HTMLInputElement>(null);

  useEffect(() => captureLeadParams(), []);

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const value = phone.current!.value.trim();
    const number = value.replace(/[\s()-]/g, '');
    const invalid = {
      phone: !/^(?:\+?7|8)?[3489]\d{9}$/.test(number),
      consent: !consent.current!.checked,
    };
    setErrors(invalid);
    setCommon('');
    if (invalid.phone || invalid.consent) {
      const field = invalid.phone ? phone : consent;
      requestAnimationFrame(() => field.current?.focus());
      return;
    }

    const form = new FormData(event.currentTarget);
    const topic = 'topic' in request ? request.topic : '';
    const details = 'details' in request ? request.details : '';
    setSending(true);
    try {
      const response = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: String(form.get('name') || ''),
          phone: value,
          message: [topic, details].filter(Boolean).join('. '),
          source: `inquiry-${request.kind}-${prefix}`,
          preset: 'inquiry',
          consent: form.get('consent') === 'on',
          consentMarketing: form.get('consentMarketing') === 'on',
          ...leadContext(form),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.ok) {
        markLeadSent();
        router.push('/spasibo');
        return;
      }
      setCommon(String(result.error || 'Заявку не приняли. Позвоните нам, пожалуйста.'));
    } catch {
      setCommon('Не дошло до сервера. Проверьте связь или позвоните нам.');
    } finally {
      setSending(false);
    }
  }

  return (
    <form className={styles.form} method="dialog" autoComplete="off" noValidate
      aria-label={action} onSubmit={validate}
      onInput={() => setCommon('')}>
      <div className={styles.field}>
        <label htmlFor={prefix + '-name'}>Имя <span>необязательно</span></label>
        <input id={prefix + '-name'} name="name" type="text" maxLength={80} placeholder="Как к вам обращаться?" />
      </div>
      <div className={styles.field}>
        <label htmlFor={prefix + '-phone'}>Телефон</label>
        <input id={prefix + '-phone'} name="phone" ref={phone} type="tel" inputMode="tel" required
          placeholder="+7 (___) ___-__-__" aria-invalid={errors.phone}
          aria-describedby={errors.phone ? prefix + '-phone-error' : undefined}
          onInput={() => errors.phone && setErrors({ ...errors, phone: false })} />
        {errors.phone && <p id={prefix + '-phone-error'} className={styles.error} role="alert">Проверьте номер телефона</p>}
      </div>
      <div>
        <div className={styles.consent}>
          <input id={prefix + '-consent'} name="consent" ref={consent} type="checkbox" required aria-invalid={errors.consent}
            aria-describedby={errors.consent ? prefix + '-consent-error' : undefined}
            onChange={() => errors.consent && setErrors({ ...errors, consent: false })} />
          <label htmlFor={prefix + '-consent'}>Даю <a href="/soglasie" target="_blank" rel="noopener">согласие на обработку персональных данных</a></label>
        </div>
        {errors.consent && <p id={prefix + '-consent-error'} className={styles.error} role="alert">Для отправки нужно согласие на обработку данных</p>}
      </div>
      <div className={styles.consent}>
        <input id={prefix + '-consent-marketing'} name="consentMarketing" type="checkbox" />
        <label htmlFor={prefix + '-consent-marketing'}>Можно присылать новости и предложения. Необязательно.</label>
      </div>
      <button type="submit" className="ped-button" disabled={sending}>{sending ? 'Отправляем…' : action}</button>
      <div className={styles.note}>
        {common && <p className={styles.error} role="alert">{common}</p>}
        <p className={styles.call}>Если не удалось отправить заявку, позвоните нам <a href={'tel:' + contactPhone.replace(/[^+\d]/g, '')}>{contactPhone}</a></p>
        <a href="/politika" target="_blank" rel="noopener">Политика обработки персональных данных</a>
      </div>
    </form>
  );
}

function Intro({ request, modal, headingId }: { request: Inquiry; modal?: boolean; headingId: string }) {
  const copy = modal && request.kind === 'home' ? homePicker : prompts[request.kind];
  return (
    <div className={styles.intro}>
      <h2 id={headingId}>{copy.title}</h2>
      {'topic' in request && (
        <div className={styles.topic}>
          <PedIcon name={request.kind === 'program' ? 'topics' : 'book'} size={23} />
          <div>{request.topic}{request.kind === 'program' && <small>{request.details}</small>}</div>
        </div>
      )}
      {(!modal || !('topic' in request)) && <p>{copy.text}</p>}
    </div>
  );
}

export default function InquiryPreview({ request, phone, email, subject, headingId = 'inquiry-title' }: {
  request: Inquiry; phone: string; email: string; subject: string; headingId?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [visibleBar, setVisibleBar] = useState(false);
  const [dialogVersion, setDialogVersion] = useState(0);
  const copy = request.kind === 'home' ? homePicker : prompts[request.kind];

  useEffect(() => {
    const section = panel.current!;
    const trigger = document.querySelector('[data-inquiry-trigger]:not([data-inquiry-trigger="bar"])');
    function measure() {
      const rect = trigger?.getBoundingClientRect();
      const onScreen = rect && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight - 94;
      // A short screen can put the home CTA below the fold. Let visitors reach both catalog links first.
      const showFallback = request.kind === 'home' && rect ? rect.bottom <= 0 : !onScreen;
      setVisibleBar(showFallback && section.getBoundingClientRect().top > window.innerHeight - 94);
    }
    const observer = new IntersectionObserver(measure, {rootMargin: '0px 0px -94px 0px'});
    observer.observe(section);
    if (trigger) observer.observe(trigger);
    measure();
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [request.kind]);

  return (
    <>
      <div className={styles.panel} ref={panel} data-inquiry={request.kind}>
        <Intro request={request} headingId={headingId} />
        <div className={styles.card}>
          <InquiryFields action={prompts[request.kind].action} prefix="inquiry" contactPhone={phone} request={request} />
        </div>
        <div className={styles.contacts}>
          <a href={'tel:' + phone.replace(/[^\d+]/g, '')} aria-label={'Позвонить ' + phone}>
            <PedIcon name="phone" size={20} />{phone}
          </a>
          <a href={'mailto:' + email + '?subject=' + encodeURIComponent(subject)} aria-label={'Написать на почту ' + email}>
            <PedIcon name="mail" size={20} /><span>{email}</span>
          </a>
        </div>
      </div>
      <div className={'ped-application-bar ' + styles.bar} hidden={!visibleBar} data-page={request.kind}>
        <div className="ped-container"><InquiryTrigger label={copy.action} variant="bar" /></div>
      </div>
      <dialog ref={dialog} className={styles.dialog} id={dialogId} aria-labelledby="dialog-title"
        onClose={() => setDialogVersion(v => v + 1)}
        onClick={e => { if (e.target === e.currentTarget) dialog.current?.close(); }}>
        <div className={styles.sheet}>
          <button type="button" className={styles.close} aria-label="Закрыть форму" onClick={() => dialog.current?.close()}>
            <PedIcon name="close" size={24} />
          </button>
          <Intro request={request} modal headingId="dialog-title" />
          <InquiryFields key={dialogVersion} action={copy.action} prefix="dialog" contactPhone={phone} request={request} />
        </div>
      </dialog>
    </>
  );
}
