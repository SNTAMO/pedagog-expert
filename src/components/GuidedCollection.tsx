import Link from 'next/link';
import {abs} from '@/lib/site';
import {directionName, typeLabel, typePath, type ProgramSummary} from '@/lib/catalog';
import {getCollection, type Collection, type Guide} from '@/lib/collections';
import {getDirectionGuide} from '@/lib/direction-guides';
import CatalogNavigation from './CatalogNavigation';
import {programs as allPrograms} from '@/lib/catalog';
import ProgramCatalog from './ProgramCatalog';
import ProgramCard from './ProgramCard';
import PedPhoto from './PedPhoto';
import ProgramContact from './ProgramContact';
import { InquiryTrigger } from './InquiryPreview';
import styles from './GuidedCollection.module.css';

type Props = {collection: Collection; guide: Guide; programs: ProgramSummary[]};

function programCount(n: number) {
  const suffix = n % 100 >= 11 && n % 100 <= 14 ? 'м' :
    n % 10 === 1 ? 'ма' : [2, 3, 4].includes(n % 10) ? 'мы' : 'м';
  return `${n} програм${suffix}`;
}

export default function GuidedCollection({collection: c, guide, programs}: Props) {
  const type = c.type!;
  const root = typePath(type);
  const direction = getDirectionGuide(c.path);
  const isHub = c.path === root;
  const catalog = guide.mode === 'catalog';
  const fixedDirection = c.path.split('/')[2];
  const count = catalog ? allPrograms.filter(p => p.type === type && (!fixedDirection || p.direction === fixedDirection)).length : programs.length;
  const other = getDirectionGuide(guide.related[0].href) ?? getCollection(guide.related[0].href);
  const crumbs = [
    {href: '/', label: 'Главная'},
    ...(isHub ? [{href: '/programmy', label: 'Каталог'}] : [{href: root, label: typeLabel(type)}]),
    ...(isHub || c.parent === root ? [] : [{href: c.parent, label: directionName(c.parent.split('/').pop()!)}])
  ];
  const groups = guide.groups.map(g => ({
    ...g, items: programs.filter(p => guide.cards[p.slug].group === g.id)
  }));
  if (programs.length !== c.programIds.length || groups.some(g => !g.items.length)
    || groups.flatMap(g => g.items).some((p, i) => p.type !== type || c.programIds[i] !== p.slug)
    || groups.reduce((n,g) => n + g.items.length, 0) !== programs.length) {
    throw new Error('Invalid collection membership: ' + c.path);
  }

  const ld = {'@context':'https://schema.org','@graph':[
    {'@type':'CollectionPage','@id':abs(c.path), name:c.title, description:c.description, url:abs(c.path)},
    {'@type':'BreadcrumbList', itemListElement:[...crumbs, {href:c.path,label:c.title}].map((item, i) =>
      ({'@type':'ListItem', position:i+1, name:item.label, item:abs(item.href)}))},
    {'@type':'ItemList', numberOfItems:programs.length, itemListElement:programs.map((p,i) =>
      ({'@type':'ListItem',position:i+1,name:p.title,url:abs('/programmy/'+p.slug)}))},
    {'@type':'FAQPage', mainEntity:c.faq.map(f =>
      ({'@type':'Question', name:f.question, acceptedAnswer:{'@type':'Answer', text:f.answer}}))}
  ]};

  const cards = <>
      {groups.length > 1 && <nav aria-label="Перейти к группе программ" className={styles.jump}>
        {groups.map(g => <a key={g.id} href={'#'+g.id}>{g.label}{!catalog && <span>{g.items.length}</span>}</a>)}
      </nav>}
      {!catalog && guide.shortcuts?.map(item =>
        <Link className={styles.shortcut} key={item.href} href={item.href}>{item.label}</Link>)}
      {groups.map(g => <section key={g.id} className={styles.group} id={g.id} aria-labelledby={g.id+'-title'}>
        <h2 id={g.id+'-title'}>{g.title}</h2>
        <div className={'ped-course-grid ped-collection-programs '+(g.items.length===3 ? styles.three : '')}>
          {g.items.map(p => <ProgramCard key={p.slug} showPhoto={false}
            program={{...p,description:guide.cards[p.slug].summary}}/>)}
        </div>
        {catalog && guide.shortcuts?.filter(item => item.label === g.label).map(item =>
          <Link key={item.href} href={item.href} className={styles.more}>Все программы по предмету «{item.label}»</Link>)}
      </section>)}
  </>;

  return <div className={styles.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(ld).replace(/</g,'\\u003c')}}/>
    <section className="ped-intro">
      <div className="ped-container">
        <nav className="ped-crumbs" aria-label="Хлебные крошки">
          {crumbs.map(item => <Link href={item.href} key={item.href}>{item.label}</Link>)}
        </nav>
        <div className={styles.hero}>
          <div>
            <div className={styles.count}>
              {programCount(count)} · Дистанционно
              {(direction || guide.mode === 'subject') && <span> ·&nbsp;{type === 'pk' ? 'Удостоверение' : 'Диплом'}</span>}
            </div>
            <h1>{c.title}</h1>
            <p className="ped-lead">{c.intro}</p>
            <div className={styles.actions}>
              <a className="ped-button" href="#vybor">Выбрать программу</a>
              <InquiryTrigger label="Получить консультацию" />
              {guide.mode ?
                <Link className="ped-text-link" href={guide.related[0].href}>
                  {type === 'pk' ? 'Перейти к переподготовке' : 'Перейти к повышению квалификации'}
                </Link> : other?.type && other.type !== type &&
                <Link className="ped-text-link" href={other.path}>
                  {other.type === 'pp' ? 'Перейти к переподготовке' : 'Перейти к повышению квалификации'}
                </Link>}
            </div>
          </div>
          <PedPhoto name={guide.photo} priority sizes="(max-width: 760px) 94vw, (max-width: 1240px) 40vw, 488px"/>
        </div>
      </div>
    </section>
    <div className="ped-container" id="vybor">
      {isHub && <CatalogNavigation type={type}/>}
      {catalog && !!guide.shortcuts?.length && <div className="ped-catalog-navigation">
        <details><summary>Подборки по школьным предметам</summary>
          <nav className="ped-link-grid" aria-label="Подборки по школьным предметам">
            {guide.shortcuts.map(item => <Link key={item.href} href={item.href}>{item.label}</Link>)}
          </nav>
        </details>
      </div>}
      {direction || guide.mode === 'subject' ? <div id="programmy">
        <ProgramCatalog fixedType={type} fixedDirection={fixedDirection}
          subjectIds={guide.mode === 'subject' ? c.programIds : undefined}
          featured={catalog} filterHours={isHub}>
          {cards}
        </ProgramCatalog>
      </div> : cards}
      <aside className={styles.alternative}>
        <p>{c.selection}</p>
        <Link className="ped-text-link" href={guide.related[0].href}>{guide.related[0].label}</Link>
      </aside>
    </div>
    <section className={styles.reading}>
      <div className="ped-container ped-reading">
        {c.sections.map(s => <section key={s.title}><h2>{s.title}</h2><p>{s.text}</p></section>)}
        <h2>Частые вопросы</h2>
        <div className="ped-faq">
          {c.faq.map(f => <details key={f.question}><summary>{f.question}</summary><p>{f.answer}</p></details>)}
        </div>
      </div>
    </section>
    <section className="ped-container">
      <h2>Смотрите также</h2>
      <nav className="ped-link-grid" aria-label="Связанные программы и разделы">
        {guide.related.slice(1).map(l => <Link key={l.href} href={l.href}>{l.label}</Link>)}
      </nav>
    </section>
    <section className="ped-section ped-help-section" id="zayavka">
      <div className="ped-container"><ProgramContact request={{kind:'direction',topic:c.title}} intro={guide.contact}/></div>
    </section>
  </div>;
}
