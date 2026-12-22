import Link from 'next/link';
import { InfoHeader, infoMetadata } from '@/components/ProjectInfo';
import PedIcon from '@/components/PedIcon';
import ProgramContact from '@/components/ProgramContact';
import styles from '@/components/ProjectInfo.module.css';

const page = {
  path: '/dokumenty',
  label: 'Документы',
  title: 'Документы и условия обучения | Педагог Эксперт',
  description: 'Лицензия СНТА, правила приёма и образцы договоров. Что проверить до зачисления и какой документ выдают после повышения квалификации или переподготовки.',
  photo: 'teacher-study',
  alt: 'Педагог изучает материалы за рабочим столом',
} as const;

export const metadata = infoMetadata(page);

export default function Documents() {
  return (
    <div className={`ped-container ${styles.page}`}>
      <InfoHeader page={page}>
        <h1>Документы и условия обучения</h1>
        <p className={styles.lead}>
          Посмотрите, кто указан в договоре как исполнитель. Если это Современная
          научно-технологическая академия (СНТА), откройте документы на сайте академии.
        </p>
        <nav className={styles.resources} aria-label="Документы на сайте СНТА">
          <a href="https://www.snta.ru/about/license/">
            <span>Лицензия СНТА</span>
            <small>№ Л035-01298-77/00273901 от 25.10.2013</small>
          </a>
          <a href="https://www.snta.ru/about/documents/">
            <span>Правила приёма на обучение</span>
            <small>В разделе «Документы» академии</small>
          </a>
          <a href="https://www.snta.ru/about/platnye-obrazovatelnye-uslugi/">
            <span>Образцы договоров</span>
            <small>Для слушателей и организаций</small>
          </a>
        </nav>
      </InfoHeader>

      <section className={`${styles.section} ${styles.columns}`}>
        <div>
          <h2>Что проверить до зачисления</h2>
          <p>Если обучение нужно для конкретной должности, заранее уточните у работодателя требования к образованию и квалификации.</p>
          <Link className={`ped-text-link ${styles.action}`} href="/kak-prohodit-obuchenie">Как поступить на обучение</Link>
        </div>
        <ol className="ped-steps">
          <li><span>1</span><div>
            <h3>Условия приёма</h3>
            <p>Сообщите специальность по диплому. Уточните, подходит ли ваше образование и какие документы нужны для зачисления.</p>
          </div></li>
          <li><span>2</span><div>
            <h3>Учебный план</h3>
            <p>Сравните темы и количество часов. Узнайте, когда проходят занятия и как сдавать итоговую аттестацию.</p>
          </div></li>
          <li><span>3</span><div>
            <h3>Договор</h3>
            <p>Сверьте название программы, сроки, порядок оплаты и возврата средств. Уточните, какая организация выдаст итоговый документ.</p>
          </div></li>
        </ol>
      </section>

      <section className={styles.section}>
        <h2>Какой документ вы получите</h2>
        <p>Вид документа зависит от программы. Его выдают после успешного завершения обучения и итоговой аттестации.</p>
        <dl className={styles.outcomes}>
          <div><dt><PedIcon name="book" />Повышение квалификации</dt><dd>Удостоверение о повышении квалификации</dd></div>
          <div><dt><PedIcon name="diploma" />Профессиональная переподготовка</dt><dd>Диплом о профессиональной переподготовке</dd></div>
        </dl>
        <Link className={`ped-button ${styles.action}`} href="/programmy">Выбрать программу</Link>
      </section>

      <ProgramContact title="Уточнить документы по программе"
        intro="Назовите программу или пришлите ссылку на неё. Расскажем, что нужно для поступления и кто выдаёт диплом или удостоверение." />
    </div>
  );
}
