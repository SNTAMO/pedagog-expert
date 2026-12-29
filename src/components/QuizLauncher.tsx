'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { pauseQuiz, quizIsQuiet } from '@/lib/lead-browser';
import styles from './QuizLauncher.module.css';

const CourseQuiz = dynamic(() => import('./CourseQuiz'), { ssr: false });
export type Trigger = 'manual' | 'timer' | 'exit' | 'scroll';

function busy() {
  if (document.visibilityState !== 'visible' || document.querySelector(
    'dialog[open],.ped-menu-toggle[aria-expanded="true"]'
  )) return true;
  // On mobile home the cookie panel scrolls out of view with the hero.
  const consent = document.getElementById('analytics-choice')?.getBoundingClientRect();
  if (consent && consent.bottom > 0 && consent.top < innerHeight) return true;
  if (document.activeElement?.matches('input,textarea,select,[contenteditable=true]')) return true;
  return Array.from(document.querySelectorAll<HTMLInputElement>('form input[type=tel],form input[name=name],form input[type=email]'))
    .some(field => field.value.trim() !== '');
}

function Launcher() {
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  useEffect(() => {
    function fromLink() {
      if (location.hash !== '#podbor-kursa' || document.querySelector('dialog[open]')) return;
      window.history.replaceState(window.history.state, '', location.pathname + location.search);
      setTrigger('manual');
    }
    fromLink();
    window.addEventListener('hashchange', fromLink);
    return () => window.removeEventListener('hashchange', fromLink);
  }, []);

  useEffect(() => {
    if (trigger || quizIsQuiet() || location.hash === '#zayavka') return;
    const mobile = matchMedia('(max-width: 767px), (pointer: coarse)');
    const started = Date.now();
    let frame = 0;
    function offer(reason: Trigger) {
      if (!busy() && !quizIsQuiet()) setTrigger(reason);
    }
    function onScroll() {
      if (!mobile.matches || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const length = document.documentElement.scrollHeight - innerHeight;
        if (length > 0 && scrollY >= length / 2) offer('scroll');
      });
    }
    function onExit(event: MouseEvent) {
      if (!mobile.matches && !event.relatedTarget && event.clientY <= 0 && Date.now() - started > 3000) offer('exit');
    }
    const timer = window.setTimeout(() => { if (!mobile.matches) offer('timer'); }, 45000);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mouseout', onExit);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mouseout', onExit);
    };
  }, [trigger]);

  return <>
    <button type="button" className={styles.launch} data-course-quiz="launch" aria-haspopup="dialog"
      onClick={() => setTrigger('manual')}>Подобрать курс</button>
    {trigger && createPortal(<CourseQuiz trigger={trigger}
      onClose={() => { pauseQuiz(7); setTrigger(null); }} />, document.body)}
  </>;
}

export default function QuizLauncher() {
  const path = usePathname();
  const eligible = /^\/(?:(?:programmy|povyshenie-kvalifikacii|perepodgotovka|blog)(?:\/[a-z0-9-]+)*|kontakty|o-proekte|dokumenty|kak-prohodit-obuchenie)?$/.test(path);
  return eligible ? <Launcher key={path} /> : null;
}
