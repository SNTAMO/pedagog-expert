import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import Link from 'next/link';
import ArticleLayout from '@/components/ArticleLayout';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Макет статьи | Локальный просмотр',robots:{index:false,follow:false}};
export default function PreviewArticle(){if(process.env.NODE_ENV!=='development')notFound();return <ArticleLayout title="Как выбрать программу повышения квалификации" description="Начните с задачи, которую хотите решить в работе. Затем сравните содержание программы, формат обучения и условия поступления." meta={<p>Выбор обучения · Демонстрационный макет, не опубликованная статья</p>} toc={[{id:'task',label:'Задача обучения'},{id:'plan',label:'Учебный план'},{id:'format',label:'Формат и условия'},{id:'compare',label:'Сравнение программ'}]}>
 <h2 id="task">Определите задачу обучения</h2><p>Сформулируйте, какие знания или приёмы вам нужны. Конкретная задача поможет отличить подходящие программы от похожих по названию.</p>
 <h2 id="plan">Проверьте учебный план</h2><p>Посмотрите, какие темы разобраны подробно и какие практические задания предусмотрены. Название курса само по себе не раскрывает его содержание.</p>
 <div className="ped-comparison"><div><strong>Что проверить</strong><strong>На что обратить внимание</strong></div>{[['Темы','Соответствуют вашей задаче'],['Практика','Есть задания для применения знаний'],['Итоговая работа','Понятны формат и критерии']].map(([a,b])=><div key={a}><span>{a}</span><span>{b}</span></div>)}</div>
 <h2 id="format">Уточните формат и условия</h2><p>Узнайте, как открывается доступ к материалам, предусмотрено ли общение с преподавателем и в каком темпе можно учиться.</p><blockquote>Сохраните учебный план и вопросы к программе до подачи заявки.</blockquote>
 <h2 id="compare">Сравните программы</h2><p>Сопоставьте несколько вариантов по одним и тем же признакам: содержание, практика, формат и поддержка. Все условия выбранной программы уточните перед поступлением.</p><Link className="ped-text-link" href="/povyshenie-kvalifikacii">Посмотреть программы повышения квалификации</Link>
 <h2>Вопросы по теме</h2><div className="ped-faq"><details><summary>Достаточно ли сравнить названия программ?</summary><p>Посмотрите также учебные темы, практику и условия обучения.</p></details><details><summary>Что подготовить перед консультацией?</summary><p>Сформулируйте свою задачу и список вопросов к выбранной программе.</p></details></div>
 <h2>Источники</h2><Link className="ped-text-link" href="/programmy">Учебные планы и описания программ</Link>
 </ArticleLayout>}
