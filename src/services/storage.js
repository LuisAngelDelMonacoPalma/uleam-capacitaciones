/* Persistencia en localStorage (la plataforma todavía no tiene base de datos).
   Todas las lecturas y escrituras van con try/catch porque el navegador puede bloquear el almacenamiento
   (modo privado, datos de sitio bloqueados, etc.). */
import {
  DEFAULT_COURSES,
  DEFAULT_COVER,
  DEFAULT_ENROLLMENTS,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_USERS,
} from '../data/seed';

const KEYS = {
  users: 'uleam_users',
  courses: 'uleam_courses',
  enrollments: 'uleam_enrollments',
  notifications: 'uleam_notifications',
};

const clone = (value) => JSON.parse(JSON.stringify(value));

function read(name, fallback) {
  try {
    const raw = localStorage.getItem(KEYS[name]);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (error) {
    console.warn(`No se pudo leer "${KEYS[name]}" de localStorage`, error);
  }
  return clone(fallback);
}

export function saveKey(name, value) {
  try {
    localStorage.setItem(KEYS[name], JSON.stringify(value));
  } catch (error) {
    console.warn(`No se pudo guardar "${KEYS[name]}" en localStorage`, error);
  }
}

// Datos guardados por versiones anteriores del prototipo: se ajustan al formato actual.
function normalizeCourse(course) {
  const oldCover = !course.cover || course.cover.startsWith('https://placehold.co') || course.cover.includes('portada-default');
  return { ...course, cover: oldCover ? DEFAULT_COVER : course.cover, modules: course.modules ?? [] };
}

function normalizeEnrollment(enrollment) {
  return {
    ...enrollment,
    completedLessons: enrollment.completedLessons ?? [],
    scores: enrollment.scores ?? {},
  };
}

export function loadState() {
  return {
    users: read('users', DEFAULT_USERS),
    courses: read('courses', DEFAULT_COURSES).map(normalizeCourse),
    enrollments: read('enrollments', DEFAULT_ENROLLMENTS).map(normalizeEnrollment),
    notifications: read('notifications', DEFAULT_NOTIFICATIONS),
  };
}
