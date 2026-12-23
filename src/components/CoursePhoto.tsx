/* eslint-disable @next/next/no-img-element */
import pictures from './course-photos.json';
import styles from './CoursePhoto.module.css';

// One stable illustration per public path. The adjacent heading names the course.
// Decorative scenes do not identify a real instructor, classroom or student.
const files: Record<string, (string | number)[]> = pictures;

export default function CoursePhoto({path, priority=false}: {path:string; priority?:boolean}) {
  const file = files[path];
  if (!file) return null;
  const [name, width] = file;
  return <img
    className={'ped-photo ' + styles.photo}
    src={`/images/education/${name}.webp`}
    width={Number(width)} height={Number(width)*2/3} alt=""
    loading={priority?'eager':'lazy'} fetchPriority={priority?'high':undefined}
    decoding="async"
  />;
}
