'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { startMeter, type MeterConfig } from '@/lib/metrika';
import styles from './AnalyticsConsent.module.css';

type Choice = { allowed: boolean; expires: number };

function readChoice(key: string): Choice | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    const item = JSON.parse(raw);
    if (typeof item?.allowed === 'boolean' && Number.isFinite(item.expires) && item.expires > Date.now()) return item;
    // Remove only this site's stale preference. A second tab may have renewed it.
    if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
  } catch { /* No saved permission. */ }
  return null;
}

export default function AnalyticsConsent({ mode, counter, domain, phone, email, days }: MeterConfig & { days: number }) {
  const pathname = usePathname();
  const key = 'pedagog.analytics.v1.' + mode + '.' + counter;
  const [choice, setChoice] = useState<Choice | null>();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const settings = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const meter = useRef<ReturnType<typeof startMeter>>(undefined);
  const [homeSlot, setHomeSlot] = useState<HTMLElement | null>(null);

  // On client-side navigation the destination page is not in the DOM until commit.
  useLayoutEffect(() => {
    setHomeSlot(pathname === '/' ? document.getElementById('home-cookie-slot') : null);
  }, [pathname]);

  useEffect(() => {
    function refresh() { setChoice(readChoice(key)); }
    function sync(e: StorageEvent) {
      if (e.key === key || e.key === null) refresh();
    }
    refresh();
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', refresh);
    };
  }, [key]);

  useEffect(() => {
    if (!choice) return;
    // Browser timeouts are limited to about 24 days.
    const expires = choice.expires;
    let timer: number;
    function check() {
      const left = expires - Date.now();
      if (left <= 0) {
        setChoice(readChoice(key));
        setDismissed(false);
      }
      else timer = window.setTimeout(check, Math.min(left, 86400000));
    }
    check();
    return () => window.clearTimeout(timer);
  }, [choice, key]);

  const allowed = choice?.allowed === true && !pathname.startsWith('/preview');
  useEffect(() => {
    if (!allowed) return;
    meter.current = startMeter({ mode, counter, domain, email, phone });
    return () => {
      meter.current?.stop();
      meter.current = undefined;
    };
  }, [allowed, mode, counter, domain, email, phone]);

  useEffect(() => { meter.current?.view(); }, [pathname, allowed]);
  useEffect(() => { if (open) panel.current?.focus(); }, [open]);

  function close() {
    if (open) settings.current?.focus({ preventScroll: true });
    setDismissed(true);
    setOpen(false);
  }

  function choose(value: boolean) {
    const next = { allowed: value, expires: Date.now() + days * 86400000 };
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Quota or private mode. Keep the choice in memory for this tab only.
      try { localStorage.removeItem(key); } catch { /* Storage is unavailable. */ }
    }
    setChoice(next);
    close();
  }

  if (choice === undefined) return null;
  const visible = open || (choice === null && !dismissed && !['/politika', '/soglasie'].includes(pathname));

  const slot = !open && pathname === '/' ? homeSlot : null;

  return <>
    <button className={styles.settings} type="button" ref={settings} aria-expanded={visible}
      aria-controls={visible ? 'analytics-choice' : undefined} onClick={() => setOpen(true)}>
      Настройки cookie
    </button>
    {visible && createPortal(
      <section id="analytics-choice" className={styles.panel} ref={panel} tabIndex={-1}
        aria-labelledby="analytics-heading" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
        <h2 id="analytics-heading">Аналитика сайта</h2>
        <button type="button" className={styles.close} aria-label="Закрыть настройки cookie" onClick={close}>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M4 4l12 12M16 4 4 16" />
          </svg>
        </button>
        <p>Разрешите Яндекс Метрике использовать cookie? Это поможет узнать, какие страницы вы смотрите и как связываетесь с нами.</p>
        <a className={styles.policy} href="/politika#analitika" target="_blank" rel="noopener">Какие данные учитываем</a>
        {choice && <p className={styles.status}>Сейчас аналитика {choice.allowed ? 'разрешена' : 'отключена'}.</p>}
        <div className={styles.actions}>
          <button type="button" onClick={choice?.allowed ? close : () => choose(true)}>{choice?.allowed ? 'Оставить как есть' : 'Разрешить'}</button>
          <button type="button" onClick={() => choose(false)}>{choice?.allowed ? 'Отозвать согласие' : 'Отказаться'}</button>
        </div>
      </section>, slot ?? document.body)}
  </>;
}
