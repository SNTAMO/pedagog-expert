import { abs, site } from '@/lib/site';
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
    // The academy handles consultations. The course provider is confirmed separately.
    const selection = {
      '@context': 'https://schema.org',
      '@type': 'Service',
      '@id': abs('/#program-selection'),
      name: 'Консультация по подбору программы для педагога',
      serviceType: 'Подбор программы дополнительного профессионального образования',
      url: abs('/kontakty'),
      // Only the contact option is offered here. Never infer a price or a zero fee.
      offers: {
        '@type': 'Offer',
        name: 'Обсудить выбор программы с академией',
        url: abs('/kontakty'),
        priceCurrency: 'RUB',
      },
      provider: {
        '@type': 'Organization',
        '@id': abs('/#organization'),
        name: site.name, legalName: site.org.legalName, telephone: phone, email,
      },
    };
    return <>
      {request.kind !== 'article' && <script type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(selection).replace(/</g,'\\u003c')}} />}
      <InquiryPreview request={request} phone={phone} email={email} subject={subject} headingId={headingId} />
    </>;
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
