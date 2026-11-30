/* Estado global de la plataforma: usuarios, cursos, inscripciones y notificaciones.
   Se carga de localStorage al iniciar y se guarda automáticamente cada vez que cambia. */
import { createContext, useContext, useEffect, useState } from 'react';
import { loadState, saveKey } from '../services/storage';
import { uid } from '../utils/ids';
import { calcProgress } from '../utils/progress';

const AppContext = createContext(null);

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return context;
}

export function AppProvider({ children }) {
  const [initial] = useState(loadState);
  const [users, setUsers] = useState(initial.users);
  const [courses, setCourses] = useState(initial.courses);
  const [enrollments, setEnrollments] = useState(initial.enrollments);
  const [notifications, setNotifications] = useState(initial.notifications);
  const [currentUserId, setCurrentUserId] = useState(null);

  useEffect(() => saveKey('users', users), [users]);
  useEffect(() => saveKey('courses', courses), [courses]);
  useEffect(() => saveKey('enrollments', enrollments), [enrollments]);
  useEffect(() => saveKey('notifications', notifications), [notifications]);

  const currentUser = users.find((user) => user.id === currentUserId) ?? null;
  const getCourse = (courseId) => courses.find((course) => course.id === courseId) ?? null;
  const getEnrollment = (userId, courseId) =>
    enrollments.find((enrollment) => enrollment.userId === userId && enrollment.courseId === courseId) ?? null;

  /* ---------- Sesión ---------- */
  const login = (emailText) => {
    const user = users.find((u) => u.email.toLowerCase() === emailText.trim().toLowerCase());
    if (!user) return null;
    setCurrentUserId(user.id);
    return user;
  };

  const loginAsRole = (role) => {
    const user = users.find((u) => u.role === role);
    if (!user) return null;
    setCurrentUserId(user.id);
    return user;
  };

  const logout = () => setCurrentUserId(null);

  /* ---------- Usuarios ---------- */
  // El correo institucional, la cédula, el rol y el id nunca se modifican desde el perfil.
  const updateUser = (userId, changes) => {
    // eslint-disable-next-line no-unused-vars
    const { email, dni, id, role, status, ...allowed } = changes;
    setUsers((prev) => prev.map((user) => (user.id === userId ? { ...user, ...allowed } : user)));
  };

  /* ---------- Notificaciones ---------- */
  const addNotification = (text) =>
    setNotifications((prev) => [{ id: uid('n'), text, date: 'Ahora' }, ...prev]);

  const clearNotifications = () => setNotifications([]);

  /* ---------- Estudiante: inscripciones y avance ---------- */
  const enroll = (courseId) => {
    if (!currentUser) return;
    const course = getCourse(courseId);
    setEnrollments((prev) =>
      prev.some((e) => e.userId === currentUser.id && e.courseId === courseId)
        ? prev
        : [...prev, { userId: currentUser.id, courseId, progress: 0, completed: false, completedLessons: [], scores: {} }],
    );
    addNotification(`Te has inscrito exitosamente en "${course?.title ?? 'el curso'}".`);
  };

  const completeItem = (courseId, itemId) => {
    if (!currentUser) return;
    const course = getCourse(courseId);
    if (!course) return;
    setEnrollments((prev) =>
      prev.map((enrollment) => {
        if (enrollment.userId !== currentUser.id || enrollment.courseId !== courseId) return enrollment;
        if (enrollment.completedLessons.includes(itemId)) return enrollment;
        const completedLessons = [...enrollment.completedLessons, itemId];
        const progress = calcProgress(course, { completedLessons });
        return { ...enrollment, completedLessons, progress, completed: progress === 100 };
      }),
    );
  };

  const recordQuizScore = (courseId, itemId, score) => {
    if (!currentUser) return;
    setEnrollments((prev) =>
      prev.map((enrollment) => {
        if (enrollment.userId !== currentUser.id || enrollment.courseId !== courseId) return enrollment;
        const best = Math.max(enrollment.scores?.[itemId] ?? 0, score);
        return { ...enrollment, scores: { ...enrollment.scores, [itemId]: best } };
      }),
    );
  };

  /* ---------- Cursos ---------- */
  const saveCourse = (course) =>
    setCourses((prev) =>
      prev.some((c) => c.id === course.id) ? prev.map((c) => (c.id === course.id ? course : c)) : [...prev, course],
    );

  const patchCourse = (courseId, changes) =>
    setCourses((prev) => prev.map((course) => (course.id === courseId ? { ...course, ...changes } : course)));

  // Administrador: aprueba la publicación o rehabilita un curso
  const approveCourse = (courseId) => {
    const course = getCourse(courseId);
    if (!course) return;
    patchCourse(courseId, { status: 'PUBLICADO', pendingAction: null });
    addNotification(`El curso "${course.title}" ha sido publicado por el administrador.`);
  };

  // Administrador: aprueba la solicitud de deshabilitación de un instructor
  const confirmDisableCourse = (courseId) => patchCourse(courseId, { status: 'DESHABILITADO', pendingAction: null });

  // Administrador: deshabilita directamente un curso publicado
  const disableCourse = (courseId) => patchCourse(courseId, { status: 'DESHABILITADO' });

  // Instructor: pide al administrador que deshabilite su curso
  const requestDisableCourse = (courseId) => {
    const course = getCourse(courseId);
    if (!course) return;
    patchCourse(courseId, { pendingAction: 'DESHABILITACION' });
    addNotification(`Solicitud enviada al Administrador para deshabilitar "${course.title}".`);
  };

  const value = {
    users,
    courses,
    enrollments,
    notifications,
    currentUser,
    getCourse,
    getEnrollment,
    login,
    loginAsRole,
    logout,
    updateUser,
    addNotification,
    clearNotifications,
    enroll,
    completeItem,
    recordQuizScore,
    saveCourse,
    approveCourse,
    confirmDisableCourse,
    disableCourse,
    requestDisableCourse,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
