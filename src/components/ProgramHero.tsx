import Link from 'next/link';
import type { CSSProperties } from 'react';
import { directionName, directionPath, hourLabel, typeLabel, typePath, type Program } from '@/lib/programs';
import CoursePhoto from './CoursePhoto';
import { InquiryTrigger } from './InquiryPreview';
import PedIcon from './PedIcon';
import styles from './ProgramHero.module.css';

function titleSize(title: string) {
  if (title.length > 115) return styles.extended;
  if (title.length > 66) return styles.long;
  if (title.length > 27) return styles.medium;
  return styles.short;
}

// Use the editorial heading when available. Some titles have a second
// sentence or a lengthy qualifier that can sit below the subject.
function titleParts(title: string) {
  if (title.length > 100) {
    const parts = title.match(/^(.{7,94}?[.:]) (.+)$/)
      ?? title.match(/^(.{24,100}?) (в (?:том числе|условиях|соответствии|организации) .{20,})$/);
    if (parts) return [parts[1], parts[2]];
  }
  return [title];
}

function topicLabel(n: number) {
  const singular = n % 10 === 1 && n % 100 !== 11;
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return n + (singular ? ' тема' : few ? ' темы' : ' тем');
}

export default function ProgramHero({ program: p }: { program: Program }) {
  const hours = hourLabel(p.hours);
  const topics = p.topics.filter(topic => !/состав дисциплин.*уточня[ею]тся/i.test(topic));
  const [subject, detail] = titleParts(p.heading ?? p.title);
  const longestWord = Math.max(...subject.split(/[\s-]+/).map(word => word.length));
  const sizing = { '--word-length': longestWord } as CSSProperties;
  const [credential, ...qualification] = p.document.split(' ');
  const path = '/programmy/' + p.slug;
  const parent = directionPath(p.type, p.direction);
  const area = directionName(p.direction);

  return (
    <section className={styles.intro} aria-labelledby="course-title" data-program-hero={p.type}>
      <nav className={'ped-container ped-crumbs ' + styles.crumbs} aria-label="Хлебные крошки">
        <Link href="/">Главная</Link><span aria-hidden="true">/</span>
        <Link href={typePath(p.type)}>{typeLabel(p.type)}</Link><span aria-hidden="true">/</span>
        {parent === path ? <span>{area}</span> : <Link href={parent}>{area}</Link>}
      </nav>
      <div className={styles.sheet}>
        <div className={styles.stage}>
          <div className={styles.copy}>
            <h1 id="course-title" className={titleSize(subject)} style={sizing}>
              <span className={styles.kind} data-training={p.type}>
                <PedIcon name={p.type === 'pk' ? 'book' : 'diploma'} size={26} />
                {typeLabel(p.type)}
              </span>{' '}
              <span>{subject}{detail && <>{' '}<span className={styles.detail}>{detail}</span></>}</span>
            </h1>
            <p className={styles.duration}><PedIcon name="clock" size={18} />{hours}</p>
            <InquiryTrigger label="Подать заявку" variant="program" />
          </div>
          <div className={styles.paper}>
            <div className={styles.print}><CoursePhoto path={path} priority /></div>
          </div>
        </div>
        <dl className={styles.facts}>
          <div className={styles.hours}>
            <dt><PedIcon name="clock" size={28} />Объём программы</dt>
            <dd>{/\d/.test(p.hours) ? hours : 'Уточняется'}</dd>
          </div>
          {p.formatLabel && <div>
            <dt><PedIcon name="laptop" size={28} />Формат обучения</dt>
            <dd>{p.formatLabel}</dd>
          </div>}
          <div className={styles.document}>
            <dt><PedIcon name="certificate" size={28} /><span className="sr-only">Итоговый документ</span></dt>
            <dd>{credential} <span>{qualification.join(' ')}</span></dd>
          </div>
          <div className={styles.jump}>
            <dt><PedIcon name="topics" size={28} />
              <a href={topics.length ? '#soderzhanie' : '#postuplenie'}>
                {topics.length ? 'Смотреть программу' : 'Узнать условия'}
              </a>
            </dt>
            <dd>{topics.length ? topicLabel(topics.length) : 'Поступление'}</dd>
          </div>
        </dl>
      </div>
      <p className={'ped-container ped-small ' + styles.note}>Условия поступления, учебный план и итоговый документ уточняются до зачисления.</p>
    </section>
  );
}
