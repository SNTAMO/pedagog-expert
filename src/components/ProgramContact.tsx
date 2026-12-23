import { site } from '@/lib/site';
import PedIcon from './PedIcon';
import InquiryPreview, { type Inquiry } from './InquiryPreview';

type ProgramContactProps = {
  title?: string;
  intro?: string;
  programTitle?: string;
  headingId?: string;
  request?: Inquiry;
};

export default function ProgramContact({
  title = 'Поможем выбрать программу',
  intro = 'Позвоните или напишите, если хотите сравнить программы или уточнить условия поступления.',
  programTitle,
  headingId,
  request,
}: ProgramContactProps) {
  const subject = programTitle ? `Вопрос о программе «${programTitle}»` : 'Помощь с выбором программы';
  const { phone, email } = site.org;

  if (request) {
    return <InquiryPreview request={request} phone={phone} email={email} subject={subject} headingId={headingId} />;
  }

  return (
    <div className="ped-help">
      <h2 id={headingId}>{title}</h2>
      <p className="ped-help-intro">{programTitle ? `«${programTitle}»` : intro}</p>
      <div className="ped-contact-methods">
        <a className="ped-button" href={`tel:${phone.replace(/[^+\d]/g, '')}`}>
          <PedIcon name="phone" size={23} />
          <span><strong>Позвонить</strong><small>{phone}</small></span>
        </a>
        <a className="ped-button ped-button-outline" href={`mailto:${email}?subject=${encodeURIComponent(subject)}`}>
          <PedIcon name="mail" size={23} />
          <span><strong>Написать на почту</strong><small>{email}</small></span>
        </a>
      </div>
    </div>
  );
}
