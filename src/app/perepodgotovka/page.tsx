import ProgramHub from '@/components/ProgramHub';
import {pageSeo} from '@/lib/page-seo';
export const metadata=pageSeo('Переподготовка педагогов | Педагог Эксперт','Профессиональная переподготовка педагогов: программы по школьным предметам, дошкольному образованию и другим направлениям. Содержание и условия обучения.','/perepodgotovka');
export default function Page(){return <ProgramHub type="pp"/>;}
