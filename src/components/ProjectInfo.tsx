import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Breadcrumbs from './Breadcrumbs';
import PedPhoto, { type PhotoName } from './PedPhoto';
import { breadcrumbLd, ldScript, organizationLd, websiteLd, webPageLd } from '@/lib/seo';
import { site } from '@/lib/site';
import styles from './ProjectInfo.module.css';

type InfoPage = {
  path: string;
  label: string;
  title: string;
  description: string;
  photo: PhotoName;
  alt: string;
};

export function infoMetadata(page: InfoPage): Metadata {
  const { path, title, description, photo, alt } = page;
  return {
    title, description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website', locale: 'ru_RU', siteName: site.name, url: path,
      title, description,
      images: [{ url: `/images/${photo}-1440.webp`, width: 1440, height: 960, alt }],
    },
  };
}

export function InfoHeader({ page, children }: { page: InfoPage; children: ReactNode }) {
  const crumbs = [{ name: 'Главная', href: '/' }, { name: page.label, href: page.path }];
  const nodes = [
    organizationLd(), websiteLd(), breadcrumbLd(crumbs, page.path),
    webPageLd({ path: page.path, name: page.title, description: page.description }),
  ];
  return (
    <header className={styles.header}>
      <script type="application/ld+json" dangerouslySetInnerHTML={ldScript(nodes)} />
      <Breadcrumbs items={crumbs} />
      <div className={styles.hero}>
        <div>{children}</div>
        <PedPhoto name={page.photo} alt={page.alt} priority
          sizes="(max-width: 700px) calc(100vw - 40px), (max-width: 840px) calc(100vw - 64px), (max-width: 1244px) 45vw, 560px" />
      </div>
    </header>
  );
}
