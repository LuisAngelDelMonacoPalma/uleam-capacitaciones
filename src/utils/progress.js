// Cálculo de avance de un estudiante en un curso, a partir de los elementos que completó.
export function countItems(course) {
  return course.modules.reduce((total, module) => total + module.items.length, 0);
}

export function calcProgress(course, enrollment) {
  const total = countItems(course);
  if (total === 0 || !enrollment) return 0;
  const validIds = new Set(course.modules.flatMap((module) => module.items.map((item) => item.id)));
  const done = enrollment.completedLessons.filter((id) => validIds.has(id)).length;
  return Math.round((done / total) * 100);
}

export const isCourseCompleted = (course, enrollment) => calcProgress(course, enrollment) === 100;
