/* Estado global de la plataforma conectado a Supabase (Auth + Postgres + Storage). */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import {
  clearNotificationsForUser,
  createPlatformUser,
  fetchPlatformData,
  fetchProfile,
  insertEnrollmentRow,
  insertNotificationRow,
  patchCourseRow,
  updateEnrollmentRow,
  updateProfileRow,
  upsertCourseRow,
} from '../services/supabaseDb';
import { calcProgress } from '../utils/progress';

const AppContext = createContext(null);

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return context;
}

export function AppProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);

  const resetSessionState = useCallback(() => {
    setCurrentUserId(null);
    setUsers([]);
    setCourses([]);
    setEnrollments([]);
    setNotifications([]);
  }, []);

  const loadSessionData = useCallback(async (userId) => {
    const profile = await fetchProfile(userId);
    if (!profile) {
      await supabase.auth.signOut();
      resetSessionState();
      throw new Error('No se encontró el perfil del usuario en la base de datos.');
    }
    if (profile.status !== 'ACTIVO') {
      await supabase.auth.signOut();
      resetSessionState();
      throw new Error('Tu cuenta se encuentra desactivada. Contacta al administrador.');
    }
    const data = await fetchPlatformData(userId);
    setUsers(data.users);
    setCourses(data.courses);
    setEnrollments(data.enrollments);
    setNotifications(data.notifications);
    setCurrentUserId(userId);
    return profile;
  }, [resetSessionState]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    let active = true;

    const init = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (active && session?.user?.id) {
          await loadSessionData(session.user.id);
        }
      } catch (error) {
        console.warn('No se pudo restaurar la sesión:', error?.message || error);
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    init();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }
      if (event === 'SIGNED_OUT' || !session?.user?.id) {
        resetSessionState();
        setAuthLoading(false);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        loadSessionData(session.user.id).catch((error) => {
          console.warn('Error al sincronizar datos de sesión:', error?.message || error);
        });
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadSessionData, resetSessionState]);

  const currentUser = users.find((user) => user.id === currentUserId) ?? null;
  const getCourse = (courseId) => courses.find((course) => course.id === courseId) ?? null;
  const getEnrollment = (userId, courseId) =>
    enrollments.find((enrollment) => enrollment.userId === userId && enrollment.courseId === courseId) ?? null;

  /* ---------- Sesión y recuperación ---------- */
  const login = async (emailText, password) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado. Agrega tus claves en el archivo .env.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailText.trim(),
      password,
    });
    if (error) {
      if (error.message?.toLowerCase().includes('email not confirmed')) {
        throw new Error('El correo aún no ha sido confirmado en Supabase Auth.');
      }
      throw new Error('Correo institucional o contraseña incorrectos.');
    }
    return loadSessionData(data.user.id);
  };

  const logout = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setPasswordRecoveryMode(false);
    resetSessionState();
  };

  const sendPasswordReset = async (emailText) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado.');
    }
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.resetPasswordForEmail(emailText.trim(), { redirectTo });
    if (error) throw new Error(error.message);
  };

  const updatePassword = async (newPassword) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
    setPasswordRecoveryMode(false);
    await logout();
  };

  /* ---------- Usuarios ---------- */
  const createUser = async (userData) => {
    const created = await createPlatformUser(userData);
    setUsers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  };

  // El correo institucional, la cédula, el rol y el id nunca se modifican desde el perfil normal.
  const updateUser = async (userId, changes) => {
    const isAdmin = currentUser?.role === 'admin';
    // eslint-disable-next-line no-unused-vars
    const { email, dni, id, role, status, ...profileOnly } = changes;
    const allowed = isAdmin ? { ...profileOnly, ...(role ? { role } : {}), ...(status ? { status } : {}) } : profileOnly;
    const updated = await updateProfileRow(userId, allowed);
    setUsers((prev) => prev.map((user) => (user.id === userId ? updated : user)));
    return updated;
  };

  /* ---------- Notificaciones ---------- */
  const addNotification = async (text, targetUserId = currentUser?.id) => {
    if (!targetUserId) return null;
    try {
      const created = await insertNotificationRow(targetUserId, text, 'Ahora');
      if (targetUserId === currentUser?.id) {
        setNotifications((prev) => [created, ...prev]);
      }
      return created;
    } catch (error) {
      console.warn('No se pudo guardar la notificación:', error?.message || error);
      return null;
    }
  };

  const clearNotifications = async () => {
    if (!currentUser) return;
    await clearNotificationsForUser(currentUser.id);
    setNotifications([]);
  };

  /* ---------- Estudiante: inscripciones y avance ---------- */
  const enroll = async (courseId) => {
    if (!currentUser) return;
    const existing = getEnrollment(currentUser.id, courseId);
    if (existing) return;
    const course = getCourse(courseId);
    const created = await insertEnrollmentRow({
      userId: currentUser.id,
      courseId,
      progress: 0,
      completed: false,
      completedLessons: [],
      scores: {},
    });
    setEnrollments((prev) => [...prev, created]);
    await addNotification(`Te has inscrito exitosamente en "${course?.title ?? 'el curso'}".`, currentUser.id);
  };

  const completeItem = async (courseId, itemId) => {
    if (!currentUser) return;
    const course = getCourse(courseId);
    const enrollment = getEnrollment(currentUser.id, courseId);
    if (!course || !enrollment) return;
    if (enrollment.completedLessons.includes(itemId)) return;

    const completedLessons = [...enrollment.completedLessons, itemId];
    const progress = calcProgress(course, { completedLessons });
    const completed = progress === 100;

    const updated = await updateEnrollmentRow(currentUser.id, courseId, {
      completedLessons,
      progress,
      completed,
    });
    setEnrollments((prev) =>
      prev.map((e) => (e.userId === currentUser.id && e.courseId === courseId ? updated : e)),
    );
  };

  const recordQuizScore = async (courseId, itemId, score) => {
    if (!currentUser) return;
    const enrollment = getEnrollment(currentUser.id, courseId);
    if (!enrollment) return;
    const best = Math.max(enrollment.scores?.[itemId] ?? 0, score);
    const scores = { ...enrollment.scores, [itemId]: best };

    const updated = await updateEnrollmentRow(currentUser.id, courseId, { scores });
    setEnrollments((prev) =>
      prev.map((e) => (e.userId === currentUser.id && e.courseId === courseId ? updated : e)),
    );
  };

  /* ---------- Cursos ---------- */
  const saveCourse = async (course) => {
    const saved = await upsertCourseRow(course);
    setCourses((prev) =>
      prev.some((c) => c.id === saved.id) ? prev.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...prev],
    );
    return saved;
  };

  const patchCourse = async (courseId, changes) => {
    const updated = await patchCourseRow(courseId, changes);
    setCourses((prev) => prev.map((course) => (course.id === courseId ? updated : course)));
    return updated;
  };

  const approveCourse = async (courseId) => {
    const course = getCourse(courseId);
    if (!course) return;
    await patchCourse(courseId, { status: 'PUBLICADO', pendingAction: null });
    await addNotification(
      `El curso "${course.title}" ha sido publicado por el administrador.`,
      course.instructorId || currentUser?.id,
    );
  };

  const confirmDisableCourse = async (courseId) => {
    await patchCourse(courseId, { status: 'DESHABILITADO', pendingAction: null });
  };

  const disableCourse = async (courseId) => {
    await patchCourse(courseId, { status: 'DESHABILITADO' });
  };

  const requestDisableCourse = async (courseId) => {
    const course = getCourse(courseId);
    if (!course) return;
    await patchCourse(courseId, { pendingAction: 'DESHABILITACION' });
    await addNotification(
      `Solicitud enviada al Administrador para deshabilitar "${course.title}".`,
      currentUser?.id,
    );
  };

  const value = {
    supabaseConfigured: isSupabaseConfigured,
    authLoading,
    passwordRecoveryMode,
    users,
    courses,
    enrollments,
    notifications,
    currentUser,
    getCourse,
    getEnrollment,
    login,
    logout,
    sendPasswordReset,
    updatePassword,
    createUser,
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
