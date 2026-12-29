'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { captureLeadParams, leadContext, markLeadSent } from '@/lib/lead-browser';
import { usePhoneMask } from './usePhoneMask';
import type { Trigger } from './QuizLauncher';
import s from './CourseQuiz.module.css';

const paths={
 back:'M14 6l-6 6 6 6',x:'M5 5l14 14M19 5L5 19',tick:'M5 12l4.5 4.5L19 7',
 cap:'M2 9l10-5 10 5-10 5z M6 11v5q6 5 12 0v-5 M22 10v6',
 clock:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0 M12 6.5V12l4 2',
 seal:'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M8 14l-1 7 5-3 5 3-1-7 M9.7 9l1.6 1.7 3.2-3.3',
 doc:'M14 2H6a2 2 0 0 0-2 2v16q0 2 2 2h12q2 0 2-2V8z M14 2v6h6 M8 12h5 M8 16l2 2 5-5',
 shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-5',
 help:'M3 14v-3a9 9 0 0 1 18 0v5q0 5-6 5h-3 M3 11h4v7H5q-2 0-2-2z M21 11h-4v7h3',
 gift:'M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8C10-2 0 5 8 8h8c8-3-2-10-4 0',
 book:'M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21q0-6 8-6t8 6',
 cal:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2 M8 3v4m8-4v4 M3 10h18 M8 14h2m4 0h2m-8 3h2',
 fast:'M14 2L4 14h7l-1 8 10-12h-7z',
 look:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
 email:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2 M3 7l9 6 9-6',
 chat:'M4 18Q2 15 3 9a9 9 0 1 1 9 12q-3 0-5-1l-4 1 1-4M8 12h.1m3.9 0h.1m3.9 0h.1',
 sms:'M5 4h14q2 0 2 2v9q0 2-2 2H9l-5 4v-4q-1 0-1-2V6q0-2 2-2 M8 9h8m-8 4h5',
 phone:'M5 3h3l2 5-2 2q2 4 6 6l2-2 5 2v3q0 3-4 2C10 19 5 14 3 7Q2 3 5 3',
 percent:'M5 19L19 5 M10 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0 M20 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 flag:'M5 22V4c4-5 10 4 15-1v11c-5 5-11-4-15 1'
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

const benefits: [keyof typeof paths, ReactNode][] = [
  ['clock', <>Доступ к обучению <b>24/7</b></>],
  ['shield', <>Есть программы университета с разрешением <b>«Сколково»</b></>],
  ['doc', <>Диплом и удостоверение можно проверить в <b>ФИС ФРДО</b></>],
  ['seal', <><b>13+ лет</b> на рынке образования</>],
  ['help', 'Бесплатная консультация'],
];

type Option = [keyof typeof paths, string, string?];
const questions: { title: string; hint?: string; options: Option[] }[] = [
 {title:'Хотите получить официальный документ от университета с разрешением «Сколково»?',hint:'Учтём это при подборе программы.',options:[['shield','Да','Мне важен такой документ'],['book','Нет','Рассмотрю другие программы']]},
 {title:'Какое обучение вас интересует?',options:[
  ['cap','Профессиональная переподготовка','Хочу сменить профессию и получить диплом'],
  ['book','Повышение квалификации','Интересует курс на 16-144 часа с удостоверением'],
  ['help','Помогите с выбором','Бесплатная консультация специалиста']
 ]},
 {title:'Когда хотите пройти обучение?',options:[['fast','Сегодня'],['clock','В течение недели'],['cal','В течение месяца'],['look','Пока присматриваюсь']]},
 {title:'Как с вами связаться?',options:[['email','Электронная почта'],['chat','MAX'],['sms','СМС'],['phone','Телефонный звонок']]},
 {title:'Выберите подарки',hint:'Можно отметить несколько вариантов.',options:[
  ['help','Бесплатная консультация','Сравним подходящие программы'],
  ['percent','Скидка 10%','Уточним, действует ли на ваш курс'],
  ['flag','Бронь места в группе','Для групп, где скоро закончится набор']
 ]}
];

const sections = ['Документы', 'Вид программы', 'Сроки', 'Способ связи', 'Ваши бонусы'];
const hints = [
  'Пришлём подборку на электронную почту.',
  'Напишем в MAX по указанному номеру.',
  'Отправим СМС на указанный номер.',
  'Перезвоним и обсудим выбор курса.',
];

function Intro() {
  return <>
    <div className={s.hero}>
      <div><h2 id="quiz-title" tabIndex={-1}>Подберём курс <em>под вашу задачу</em></h2>
        <p>Ответьте на 4 коротких вопроса.</p>
      </div>
      <Image unoptimized loading="eager" src="/images/quiz-shield.svg" width="240" height="214" alt="" />
    </div>
    <ul className={s.benefits}>{benefits.map(([name, text]) =>
      <li key={name}><Icon name={name} /><span>{text}</span></li>)}</ul>
    <div className={s.gift}><Icon name="gift" /><div><strong>В конце подарок!</strong>
      Выберите консультацию, скидку или бронь места.</div></div>
  </>;
}

function ContactFields({ defaults, mail }: { defaults: FormData | null; mail: boolean }) {
  const phone = usePhoneMask();
  return <>
    <div className={s.fieldGroup}>
      <label className={s.fieldRow}>Номер телефона
        <span className={s.field}><Icon name="phone" />
          <input type="tel" name="phone" ref={phone} required autoComplete="tel"
            placeholder="+7 (___) ___-__-__" defaultValue={String(defaults?.get('phone') || '')} />
        </span>
      </label>
      <label className={s.fieldRow}>Имя
        <span className={s.field}><Icon name="person" />
          <input type="text" name="name" required maxLength={80} autoComplete="name"
            placeholder="Как к вам обращаться?" defaultValue={String(defaults?.get('name') || '')} />
        </span>
      </label>
      <label className={s.fieldRow}>Электронная почта{!mail && <span> · необязательно</span>}
        <span className={s.field}><Icon name="email" />
          <input type="email" name="email" required={mail} maxLength={200} autoComplete="email"
            placeholder="name@example.ru" defaultValue={String(defaults?.get('email') || '')} />
        </span>
      </label>
    </div>
    <label className={s.consent}>
      <input type="checkbox" name="consent" defaultChecked={defaults?.has('consent')} required />
      <span>Даю <a href="/soglasie" target="_blank" rel="noopener">согласие на обработку персональных данных</a></span>
    </label>
    <a className={s.policy} href="/politika" target="_blank" rel="noopener">Политика обработки персональных данных</a>
    <label className={s.trap} aria-hidden="true">Сайт<input name="website" autoComplete="off" tabIndex={-1} /></label>
  </>;
}

export default function CourseQuiz({ trigger, onClose }: { trigger: Trigger; onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<number | null>(null);
  const locked = useRef(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [defaults, setDefaults] = useState<FormData | null>(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const question = questions[step - 1];
  const channel = answers[3];
  const complete = step === 7;
  const progress = complete ? 100 : Math.round((step + 0.5) * 100 / 7);

  useEffect(() => {
    const node = dialog.current!;
    const root = document.documentElement;
    const previous = root.style.overflow;
    captureLeadParams();
    root.style.overflow = 'hidden';
    node.showModal();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      node.close();
      root.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    viewport.current!.scrollTop = 0;
    dialog.current?.querySelector<HTMLElement>('#quiz-title')?.focus({ preventScroll: true });
  }, [step]);

  function back() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (formRef.current) setDefaults(new FormData(formRef.current));
    setError('');
    setStep(step - 1);
  }

  function choose(index: number) {
    if (timer.current !== null) return;
    setAnswers(previous => {
      const next = [...previous];
      next[step - 1] = index;
      return next;
    });
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setStep(step + 1);
    }, 165);
  }

  function toggle(index: number) {
    setPicked(previous => previous.includes(index)
      ? previous.filter(i => i !== index) : [...previous, index].sort());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    const node = event.currentTarget;
    const form = new FormData(node);
    const name = String(form.get('name') || '').trim();
    const phone = String(form.get('phone') || '').trim();
    const email = String(form.get('email') || '').trim();
    const consent = form.get('consent') === 'on';
    function invalid(key: string, text: string) {
      const field = node.elements.namedItem(key) as HTMLInputElement;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', 'course-quiz-error');
      field.focus();
      setError(text);
    }
    if (!/^(?:\+?7|8)?[3489]\d{9}$/.test(phone.replace(/[\s()-]/g, ''))) {
      return invalid('phone', 'Проверьте номер телефона. После +7 нужно 10 цифр.');
    }
    if (name.length < 2) return invalid('name', 'Укажите имя, минимум две буквы.');
    if ((channel === 0 || email) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return invalid('email', 'Укажите адрес электронной почты, например name@example.ru.');
    }
    if (!consent) return invalid('consent', 'Для отправки нужно согласие на обработку персональных данных.');

    const page = document.querySelector('main h1')?.textContent?.trim().slice(0, 240);
    const message = [
      'Подбор курса' + (page ? ' (' + page + ')' : ''),
      'Документ от университета с разрешением «Сколково»: ' + questions[0].options[answers[0]][1],
      'Обучение: ' + questions[1].options[answers[1]][1],
      'Срок: ' + questions[2].options[answers[2]][1],
      'Связь: ' + questions[3].options[channel][1],
      'Подарки: ' + (picked.map(i => questions[4].options[i][1]).join(', ') || 'Без подарков'),
    ].join('\n');

    setError('');
    locked.current = true;
    setSending(true);
    try {
      const response = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          name, phone, email, message, source: 'course-quiz-' + trigger, preset: 'inquiry',
          website: form.get('website'), consent, consentMarketing: false, ...leadContext(form),
        }),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.ok === true) {
        markLeadSent();
        setStep(7);
        timer.current = window.setTimeout(() => router.push('/spasibo'), 550);
        return;
      }
      setError(result?.error || 'Заявку не приняли. Проверьте данные и попробуйте ещё раз.');
    } catch {
      setError('Не удалось подтвердить отправку. Проверьте соединение и попробуйте ещё раз.');
    }
    locked.current = false;
    setSending(false);
    requestAnimationFrame(() => document.getElementById('course-quiz-error')?.scrollIntoView({ block: 'nearest' }));
  }

  return <dialog id="course-quiz" data-page={step} className={s.dialog} ref={dialog} aria-labelledby="quiz-title"
    onCancel={event => { event.preventDefault(); if (!sending) onClose(); }}
    onClick={event => { if (event.target === event.currentTarget && !sending) onClose(); }}>
    <div className={s.shell}>
      <div className={s.bar}>
        {step > 0 && !complete ? <button type="button" className={s.back} disabled={sending} onClick={back}>
          <Icon name="back" />Назад
        </button> : <span />}
        <button type="button" aria-label="Закрыть" className={s.x} onClick={onClose} disabled={sending}><Icon name="x" /></button>
      </div>
      <div className={s.viewport} ref={viewport}>
        <div className={s.screen + ' ' + s.enter} key={step}>
          {step === 0 && <Intro />}
          {question && <>
            <div className={s.eyebrow}>{sections[step - 1]}</div>
            <h2 id="quiz-title" tabIndex={-1}>{question.title}</h2>
            {question.hint && <p>{question.hint}</p>}
            <div className={s.options + (step === 3 || step === 4 ? ' ' + s.split : '')}
              role="group" aria-labelledby="quiz-title">
              {question.options.map(([name, label, hint], index) => {
                const content = <>
                  <span className={s.badge}><Icon name={name} /></span>
                  <span className={s.copy}><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
                  <span className={s.mark}><Icon name="tick" /></span>
                </>;
                return step === 5
                  ? <label key={name} className={s.choice}>
                      <input type="checkbox" checked={picked.includes(index)} onChange={() => toggle(index)} />{content}
                    </label>
                  : <button type="button" key={name} className={s.choice}
                      aria-pressed={answers[step - 1] === index} onClick={() => choose(index)}>{content}</button>;
              })}
            </div>
          </>}
          {step === 6 && <>
            <div className={s.eyebrow}>{!picked.length ? 'Подбор программы' :
              picked.length === 1 ? 'Подарок выбран' : 'Подарков выбрано: ' + picked.length}</div>
            <h2 id="quiz-title" tabIndex={-1}>Оставьте контакты</h2>
            <p>{hints[channel]}</p>
            <form id="course-quiz-form" method="dialog" ref={formRef} noValidate onSubmit={submit}
              aria-busy={sending} onInput={event => {
                const input = event.target as HTMLInputElement;
                input.removeAttribute('aria-invalid');
                input.removeAttribute('aria-describedby');
                setError('');
              }}>
              <ContactFields defaults={defaults} mail={channel === 0} />
              <div id="course-quiz-error" className={s.error} role="alert">{error}</div>
            </form>
          </>}
          {complete && <h2 id="quiz-title" tabIndex={-1}>Заявка отправлена</h2>}
        </div>
      </div>
      <div className={s.foot}>
        <div className={s.moves}>
          {step === 0 && <button type="button" data-quiz-start="" className={s.primary}
            onClick={() => setStep(1)}>Начать подбор</button>}
          {step === 5 && <button type="button" className={s.primary} onClick={() => setStep(6)}>
            {picked.length ? 'Продолжить' : 'Продолжить без подарков'}
          </button>}
          {step === 6 && <button type="submit" form="course-quiz-form" className={s.primary} disabled={sending}>
            {sending ? 'Отправляем…' : 'Оставить заявку'}
          </button>}
        </div>
        <div className={s.line}>
          <span className={s.step}>{complete ? 'Готово' : 'Шаг ' + (step + 1) + ' из 7'}</span>
          <span className={s.detail}>{complete ? <><Icon name="tick" />100%</> :
            step === 6 ? <><Icon name="gift" />Последний шаг!</> :
            step === 5 ? (picked.length ? 'Выбрано: ' + picked.length : 'Подарки на выбор') :
            step > 0 ? <><Icon name="gift" />В конце подарок</> : null}</span>
        </div>
        <div className={s.progress} role="progressbar" aria-label="Подбор курса" aria-valuenow={progress}>
          <div style={{ width: progress + '%' }} />
        </div>
      </div>
    </div>
  </dialog>;
}
