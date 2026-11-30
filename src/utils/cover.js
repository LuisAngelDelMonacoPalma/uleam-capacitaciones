import defaultCover from '../assets/portada-default.webp';
import { DEFAULT_COVER } from '../data/seed';

// Devuelve la imagen de portada de un curso. Por ahora todos usan la portada por defecto;
// cuando exista una base de datos se podrán guardar portadas propias (una URL) en course.cover.
export function courseCover(course) {
  return !course.cover || course.cover === DEFAULT_COVER ? defaultCover : course.cover;
}
