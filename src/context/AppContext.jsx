/* Estado global de la plataforma conectado a Supabase (Auth + Postgres + Storage). */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import {
  clearNotificationsForUser,
  createPlatformUser,
  deleteCourseRow,
  deletePlatformUser,
  fetchAdminIds,
  fetchNotificationsForUser,
  fetchPlatformData,
  fetchProfile,
  insertEnrollmentRow,
  insertNotificationRow,
  mapNotificationRow,
  notifyAdminsInDatabase,
  patchCourseRow,
  updateEnrollmentRow,
  updateProfileRow,
  upsertCourseRow,
} from '../services/supabaseDb';
import { cleanupCourseStorage } from '../services/supabaseStorage';
import { formatNotificationDate } from '../utils/dates';
import { calcProgress } from '../utils/progress';
import { normalizeName, pickBetterQuizScore } from '../utils/quiz';

const AppContext = createContext(null);

function hasRecoveryUrlParam() {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  return /(?:^|[?#&])type=recovery(?:&|$)/.test(hash) || /(?:^|[?&])type=recovery(?:&|$)/.test(search);
}

// Supabase emite un JWT con amr: [{ method: 'recovery' }] para los enlaces de restablecimiento.
// Detectarlo evita que recargar la página restaure la sesión temporal como sesión normal.
function isRecoverySession(session) {
  const token = session?.access_token;
  if (!token) return false;
  try {
    const base64 = token.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
    if (!base64) return false;
    const payload = JSON.parse(atob(base64));
    return Array.isArray(payload?.amr) && payload.amr.some((entry) => entry?.method === 'recovery');
  } catch {
    return false;
  }
}

const INITIAL_RECOVERY_IN_URL = hasRecoveryUrlParam();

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
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(INITIAL_RECOVERY_IN_URL);
  const passwordRecoveryRef = useRef(INITIAL_RECOVERY_IN_URL);

  const resetSessionState = useCallback(() => {
    setCurrentUserId(null);
    setUsers([]);
    setCourses([]);
    setEnrollments([]);
    setNotifications([]);
  }, []);

  const enterRecoveryMode = useCallback(() => {
    passwordRecoveryRef.current = true;
    setPasswordRecoveryMode(true);
    resetSessionState();
  }, [resetSessionState]);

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
          if (passwordRecoveryRef.current || isRecoverySession(session)) {
            enterRecoveryMode();
          } else {
            await loadSessionData(session.user.id);
          }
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
        enterRecoveryMode();
        setAuthLoading(false);
        return;
      }
      if (event === 'SIGNED_OUT' || !session?.user?.id) {
        passwordRecoveryRef.current = false;
        setPasswordRecoveryMode(false);
        resetSessionState();
        setAuthLoading(false);
        return;
      }
      if (passwordRecoveryRef.current || isRecoverySession(session)) {
        enterRecoveryMode();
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
  }, [enterRecoveryMode, loadSessionData, resetSessionState]);

  const currentUser = users.find((user) => user.id === currentUserId) ?? null;
  const getCourse = (courseId) => courses.find((course) => course.id === courseId) ?? null;
  const getEnrollment = (userId, courseId) =>
    enrollments.find((enrollment) => enrollment.userId === userId && enrollment.courseId === courseId) ?? null;

  /* ---------- Sesión y recuperación ---------- */
  const login = async (emailText, password) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado. Agrega tus claves en el archivo .env.');
    }
    passwordRecoveryRef.current = false;
    setPasswordRecoveryMode(false);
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
    passwordRecoveryRef.current = false;
    setPasswordRecoveryMode(false);
    resetSessionState();
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  const sendPasswordReset = async (emailText) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado.');
    }
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabase.auth.resetPasswordForEmail(emailText.trim(), { redirectTo });
    if (error) {
      const msg = error.message?.toLowerCase() || '';
      if (msg.includes('rate limit') || error.status === 429) {
        throw new Error('Se alcanzó el límite de envío de correos de recuperación. Espera unos minutos e inténtalo de nuevo.');
      }
      throw new Error(error.message);
    }
  };

  const updatePassword = async (newPassword) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase no está configurado.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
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
      const created = await insertNotificationRow(targetUserId, text, formatNotificationDate(new Date()));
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
    try {
      await notifyAdminsInDatabase(text);
      return;
    } catch (error) {
      if (!error?.missingRpc) {
        throw new Error(error?.message || 'No se pudo notificar a los administradores.');
      }
    }

    // Respaldo si todavía no se ejecutó notify_admins en el SQL Editor.
    let adminIds = users
      .filter((u) => u.role === 'admin' && u.status === 'ACTIVO')
      .map((u) => u.id);

    if (adminIds.length === 0) {
      adminIds = await fetchAdminIds();
    }

    if (currentUser?.role === 'admin' && !adminIds.includes(currentUser.id)) {
      adminIds = [...adminIds, currentUser.id];
    }

    const uniqueAdminIds = [...new Set(adminIds)];
    if (uniqueAdminIds.length === 0) {
      throw new Error('No hay administradores activos para notificar. Ejecuta la función notify_admins en Supabase.');
    }

    try {
      for (const adminId of uniqueAdminIds) {
        await insertNotificationRow(adminId, text, formatNotificationDate(new Date()));
      }
    } catch (error) {
      const denied = error?.code === '42501' || /row-level security/i.test(error?.message || '');
      if (denied) {
        throw new Error('La base de datos rechazó la notificación al administrador. Ejecuta de nuevo el bloque de notify_admins en supabase/schema.sql.');
      }
      throw new Error(error?.message || 'No se pudo notificar a los administradores.');
    }
  };

  const refreshNotifications = useCallback(async () => {
    if (!currentUserId || !supabase) return;
    const rows = await fetchNotificationsForUser(currentUserId);
    setNotifications(rows);
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId || !supabase) return undefined;

    const onFocus = () => {
      refreshNotifications().catch((error) => {
        console.warn('No se pudieron actualizar las notificaciones:', error?.message || error);
      });
    };

    window.addEventListener('focus', onFocus);

    const channel = supabase
      .channel(`notifications:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${currentUserId}`,
        },
        (payload) => {
          const created = mapNotificationRow(payload.new);
          if (!created) return;
          setNotifications((prev) => (prev.some((item) => item.id === created.id) ? prev : [created, ...prev]));
        },
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', onFocus);
      supabase.removeChannel(channel);
    };
  }, [currentUserId, refreshNotifications]);

  const clearNotifications = async () => {
    if (!currentUser) return;
    await clearNotificationsForUser(currentUser.id);
    setNotifications([]);
  };

  /* ---------- Estudiante: inscripciones y avance ---------- */
  const enroll = async (courseId) => {
    if (!currentUser) return;
    if (currentUser.role !== 'estudiante') {
      throw new Error('Solo los estudiantes pueden inscribirse en los cursos.');
    }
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
    const saved = await upsertCourseRow(course);
    setCourses((prev) =>
      prev.some((c) => c.id === saved.id) ? prev.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...prev],
    );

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
    await notifyAdmins(
      `Solicitud de deshabilitación: el instructor "${currentUser?.name ?? 'desconocido'}" solicita deshabilitar el curso "${course.title}".`,
    );
    await addNotification(
      `Solicitud enviada al Administrador para deshabilitar "${course.title}".`,
      currentUser?.id,
    );
  };

  const requestDeleteCourse = async (courseId) => {
    const course = getCourse(courseId);
    if (!course) return;
    await patchCourse(courseId, { pendingAction: 'ELIMINACION' });
    await notifyAdmins(
      `Solicitud de eliminación: el instructor "${currentUser?.name ?? 'desconocido'}" solicita eliminar el curso "${course.title}".`,
    );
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
    refreshNotifications,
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