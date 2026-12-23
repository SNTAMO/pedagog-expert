import Link from 'next/link';
import { InfoHeader, infoMetadata } from '@/components/ProjectInfo';
import PedIcon from '@/components/PedIcon';
import ProgramContact from '@/components/ProgramContact';
import { directions, programs, typePath } from '@/lib/catalog';
import { site } from '@/lib/site';
import styles from '@/components/ProjectInfo.module.css';

const page = {
  path: '/o-proekte',
  label: 'О проекте',
  title: 'О проекте «Педагог Эксперт» | Обучение для педагогов',
  description: 'Как выбрать повышение квалификации или профессиональную переподготовку в каталоге «Педагог Эксперт» и обсудить учебный план со специалистами СНТА.',
  photo: 'editorial/about',
  alt: 'Методисты обсуждают подборку программ у доски',
} as const;

export const metadata = infoMetadata(page);

export default function About() {
  return (
    <div className={`ped-container ${styles.page}`}>
      <InfoHeader page={page}>
        <h1>Педагог Эксперт</h1>
        <p className={styles.lead}>
          Мы помогаем учителям, воспитателям и другим специалистам выбрать программу
          дополнительного профессионального образования. В каталоге можно сравнить темы занятий,
          количество часов и итоговые документы.
        </p>
        <dl className={styles.numbers}>
          <div><dt>Программ в каталоге</dt><dd>{programs.length}</dd></div>
          <div><dt>Направлений</dt><dd>{directions.length}</dd></div>
        </dl>
        <Link className={`ped-button ${styles.action}`} href="/programmy">Выбрать программу</Link>
      </InfoHeader>

      <section className={styles.section}>
        <h2>Какой вид обучения выбрать?</h2>
        <div className={styles.choices}>
          <Link href={typePath('pk')}>
            <PedIcon name="book" size={30} />
            <h3>Повышение квалификации</h3>
            <p>Выберите этот вариант, если хотите освоить новые методы в своей работе. Например, научиться готовить девятиклассников к ОГЭ по математике.</p>
            <span>Смотреть курсы</span>
          </Link>
          <Link href={typePath('pp')}>
            <PedIcon name="diploma" size={30} />
            <h3>Профессиональная переподготовка</h3>
            <p>Подойдёт, если планируете освоить новое направление. Например, хотите стать воспитателем и научиться планировать занятия в детском саду.</p>
            <span>Смотреть программы</span>
          </Link>
        </div>
      </section>

      <section className={`${styles.section} ${styles.columns}`}>
        <div>
          <h2>Кто поможет с выбором</h2>
          <p>На вопросы об обучении отвечают специалисты Современной научно-технологической академии (СНТА).</p>
          <p>Расскажите, какое у вас образование и чем вы хотите заниматься. Мы поможем сопоставить учебные планы и уточним условия поступления.</p>
        </div>
        <div className={styles.details}>
          <h3>Об академии</h3>
          <p>{site.org.legalName}</p>
          <dl>
            <div><dt>ИНН</dt><dd>{site.org.inn}</dd></div>
            <div><dt>ОГРН</dt><dd>{site.org.ogrn}</dd></div>
          </dl>
          <nav className={styles.links} aria-label="Сведения об обучении">
            <Link href="/dokumenty">Документы и условия обучения</Link>
            <Link href="/kontakty">Контакты и реквизиты</Link>
          </nav>
        </div>
      </section>

      <ProgramContact title="Сравним программы вместе"
        intro="Если вы уже выбрали несколько курсов, пришлите ссылки на них. Разберём, чем отличаются темы, объём и итоговый документ." />
    </div>
  );
}
