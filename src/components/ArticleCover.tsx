/* eslint-disable @next/next/no-img-element */
import styles from './ArticleCover.module.css';

type Props = {src: string; alt: string; priority?: boolean; lead?: boolean};

export default function ArticleCover({src, alt, priority=false, lead=false}: Props) {
  if (!src) return null;
  const editorial = /^\/images\/editorial\/[a-z0-9-]+-1440\.webp$/.test(src);
  const variants = editorial ? [640,960,1440]
    .map(w=>src.replace(/1440\.webp$/, w+'.webp')+' '+w+'w').join(', ') : undefined;
  return <img className={'ped-photo '+(lead ? styles.lead : styles.card)}
    src={src} srcSet={variants} alt={alt || ''}
    sizes={lead?'(max-width: 1230px) calc(100vw - 40px), 1180px':'(max-width: 700px) calc(100vw - 40px), (max-width: 1230px) 48vw, 580px'}
    width={editorial?1440:1280} height={editorial?960:720}
    loading={priority?'eager':'lazy'} fetchPriority={priority?'high':undefined} decoding="async"/>;
}
