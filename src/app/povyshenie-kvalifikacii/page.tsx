import ProgramHub from '@/components/ProgramHub';
import {pageSeo} from '@/lib/page-seo';
export const metadata=pageSeo('Повышение квалификации педагогов | Педагог Эксперт','Повышение квалификации педагогов: выберите направление, сравните предметные темы, объём и формат программ. Учебные планы и условия поступления.','/povyshenie-kvalifikacii');
export default function Page(){return <ProgramHub type="pk"/>;}
