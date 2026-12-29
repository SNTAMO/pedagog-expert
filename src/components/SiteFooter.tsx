import Link from 'next/link';
import QuizLauncher from './QuizLauncher';
import ConsentScript from './ConsentScript';
export default function SiteFooter(){return <footer className="ped-footer"><div className="ped-container"><div className="ped-footer-top"><Link href="/" className="ped-brand">Педагог Эксперт</Link><nav aria-label="Нижняя навигация"><QuizLauncher />{[['/o-proekte','О проекте'],['/programmy','Программы'],['/blog','Блог'],['/dokumenty','Документы'],['/kontakty','Контакты']].map(([href,label])=><Link key={href} href={href}>{label}</Link>)}</nav></div><div className="ped-footer-bottom"><p>Дополнительное профессиональное образование для педагогов</p>
 <nav className="ped-privacy-links" aria-label="Персональные данные">
   <Link href="/politika">Политика обработки персональных данных</Link>
   <Link href="/soglasie">Согласие на обработку данных</Link>
   <ConsentScript />
 </nav>
 </div></div></footer>}
