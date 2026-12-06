/* Estado global de la plataforma conectado a Supabase (Auth + Postgres + Storage). */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import {
  clearNotificationsForUser,
  createPlatformUser,
  deleteCourseRow,
  deletePlatformUser,
  fetchAdminIds,
  fetchPlatformData,
  fetchProfile,
  insertEnrollmentRow,
  insertNotificationRow,
  patchCourseRow,
  updateEnrollmentRow,
  updateProfileRow,
  upsertCourseRow,
} from '../services/supabaseDb';
import { cleanupCourseStorage } from '../services/supabaseStorage';
import { calcProgress } from '../utils/progress';
import { normalizeName, pickBetterQuizScore } from '../utils/quiz';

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
    if (userData.role === 'admin') {
      throw new Error('No está permitido crear usuarios administradores.');
    }
    const created = await createPlatformUser(userData);
    setUsers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  };

  const deleteUser = async (userId) => {
    if (!currentUser || currentUser.role !== 'admin') {
      throw new Error('Solo un administrador puede eliminar usuarios.');
    }
    if (userId === currentUser.id) {
      throw new Error('No puedes eliminar tu propia cuenta.');
    }
    const target = users.find((u) => u.id === userId);
    if (target?.role === 'admin') {
      throw new Error('No está permitido eliminar a otro usuario administrador.');
    }
    await deletePlatformUser(userId);
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    setEnrollments((prev) => prev.filter((e) => e.userId !== userId));
    setCourses((prev) => prev.map((c) => (c.instructorId === userId ? { ...c, instructorId: null } : c)));
  };

  // El correo institucional, la cédula, el rol y el id nunca se modifican desde el perfil normal.
  // Un administrador no puede modificar el perfil de otro administrador ni asignar el rol 'admin'.
  const updateUser = async (userId, changes) => {
    const isAdmin = currentUser?.role === 'admin';
    const target = users.find((u) => u.id === userId);
    if (isAdmin && target?.role === 'admin' && target.id !== currentUser.id) {
      throw new Error('No está permitido modificar los datos de otro usuario administrador.');
    }
    // eslint-disable-next-line no-unused-vars
    const { email, dni, id, role, status, ...profileOnly } = changes;
    const safeRole = role && role !== 'admin' ? role : undefined;
    const allowed =
      isAdmin && userId !== currentUser.id
        ? { ...profileOnly, ...(safeRole ? { role: safeRole } : {}), ...(status ? { status } : {}) }
        : profileOnly;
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

  const notifyAdmins = async (text) => {
    const idsFromState = users
      .filter((u) => u.role === 'admin' && u.status === 'ACTIVO')
      .map((u) => u.id);

    let adminIds = idsFromState;
    if (adminIds.length === 0) {
      try {
        adminIds = await fetchAdminIds();
      } catch (error) {
        console.warn('No se pudieron obtener los administradores:', error?.message || error);
      }
    }

    if (currentUser?.role === 'admin' && !adminIds.includes(currentUser.id)) {
      adminIds = [...adminIds, currentUser.id];
    }

    const uniqueAdminIds = [...new Set(adminIds)];
    for (const adminId of uniqueAdminIds) {
      await addNotification(text, adminId);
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

  const recordQuizScore = async (courseId, itemId, result) => {
    if (!currentUser) return;
    const enrollment = getEnrollment(currentUser.id, courseId);
    if (!enrollment) return;
    const normalized =
      typeof result === 'object' ? result : { score: result, total: result, percentage: 100 };
    const best = pickBetterQuizScore(enrollment.scores?.[itemId], normalized);
    const scores = { ...enrollment.scores, [itemId]: best };

    const updated = await updateEnrollmentRow(currentUser.id, courseId, { scores });
    setEnrollments((prev) =>
      prev.map((e) => (e.userId === currentUser.id && e.courseId === courseId ? updated : e)),
    );
  };

  /* ---------- Cursos ---------- */
  const saveCourse = async (course) => {
    const duplicate = courses.some(
      (c) => c.id !== course.id && normalizeName(c.title) === normalizeName(course.title),
    );
    if (duplicate) {
      throw new Error('Ya existe un curso con ese nombre.');
    }
    const previous = getCourse(course.id);
    const saved = await upsertCourseRow(course);
    setCourses((prev) =>
      prev.some((c) => c.id === saved.id) ? prev.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...prev],
    );

    if (saved.pendingAction === 'DESHABILITACION' && previous?.pendingAction !== 'DESHABILITACION') {
      await notifyAdmins(
        `Solicitud de deshabilitación: el instructor "${currentUser?.name ?? 'desconocido'}" solicita deshabilitar el curso "${saved.title}".`,
      );
    } else if (saved.pendingAction === 'ELIMINACION' && previous?.pendingAction !== 'ELIMINACION') {
      await notifyAdmins(
        `Solicitud de eliminación: el instructor "${currentUser?.name ?? 'desconocido'}" solicita eliminar el curso "${saved.title}".`,
      );
    }

    return saved;
  };

  const deleteCourse = async (courseId) => {
    const course = getCourse(courseId);
    if (!course) throw new Error('Curso no encontrado.');
    if (currentUser?.role !== 'admin' && course.status !== 'BORRADOR') {
      throw new Error('Solo se pueden eliminar cursos en estado Borrador.');
    }
    if (currentUser?.role !== 'admin' && course.instructorId !== currentUser?.id) {
      throw new Error('No tienes permiso para eliminar este borrador.');
    }
    await deleteCourseRow(courseId);
    await cleanupCourseStorage(course);
    setCourses((prev) => prev.filter((c) => c.id !== courseId));
    setEnrollments((prev) => prev.filter((e) => e.courseId !== courseId));
  };

  const patchCourse = async (courseId, changes) => {
    const previous = getCourse(courseId);
    const updated = await patchCourseRow(courseId, changes);
    setCourses((prev) => prev.map((course) => (course.id === courseId ? updated : course)));

    if (changes.pendingAction === 'DESHABILITACION' && previous?.pendingAction !== 'DESHABILITACION') {
      await notifyAdmins(
        `Solicitud de deshabilitación: el instructor "${currentUser?.name ?? 'desconocido'}" solicita deshabilitar el curso "${updated.title}".`,
      );
    } else if (changes.pendingAction === 'ELIMINACION' && previous?.pendingAction !== 'ELIMINACION') {
      await notifyAdmins(
        `Solicitud de eliminación: el instructor "${currentUser?.name ?? 'desconocido'}" solicita eliminar el curso "${updated.title}".`,
      );
    }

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

  const requestDeleteCourse = async (courseId) => {
    const course = getCourse(courseId);
    if (!course) return;
    await patchCourse(courseId, { pendingAction: 'ELIMINACION' });
    await addNotification(
      `Solicitud enviada al Administrador para eliminar "${course.title}".`,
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
    setEnrollments,
    notifications,
    currentUser,
    getCourse,
    getEnrollment,
    login,
    logout,
    sendPasswordReset,
    updatePassword,
    createUser,
    deleteUser,
    updateUser,
    addNotification,
    notifyAdmins,
    clearNotifications,
    enroll,
    completeItem,
    recordQuizScore,
    saveCourse,
    deleteCourse,
    approveCourse,
    confirmDisableCourse,
    disableCourse,
    patchCourse,
    requestDisableCourse,
    requestDeleteCourse,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}