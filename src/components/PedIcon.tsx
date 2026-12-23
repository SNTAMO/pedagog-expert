import type { CSSProperties } from 'react';

type IconName =
  | 'book' | 'diploma' | 'clock' | 'laptop' | 'certificate' | 'topics'
  | 'blocks' | 'school' | 'board' | 'speech' | 'hand' | 'mind'
  | 'check' | 'article' | 'phone' | 'mail' | 'chat' | 'menu' | 'close';

export const directionIcons: Partial<Record<string, IconName>> = {
  doshkolnoe: 'blocks',
  shkolnoe: 'school',
  predmety: 'board',
  logopediya: 'speech',
  defektologiya: 'hand',
  psihologiya: 'mind',
};

type IconProps = {
  name?: IconName;
  size?: number;
  className?: string;
  style?: CSSProperties;
};

export default function PedIcon({ name = 'book', size = 28, className = '', style }: IconProps) {
  return (
    <svg
      className={`ped-icon ${className}`.trim()}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 256 256"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <use href={`/images/ped-icons.svg#${name}`} />
    </svg>
  );
}
