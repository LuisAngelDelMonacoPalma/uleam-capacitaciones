import { DEFAULT_COVER } from '../data/seed';
import { formatNotificationDate } from '../utils/dates';
import { createEphemeralAuthClient, isSupabaseConfigured, supabase } from './supabase';

export function mapProfileRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    phone: row.phone ?? '',
    dni: row.dni ?? '',
    country: row.country ?? 'Ecuador',
    nationality: row.nationality ?? 'Ecuatoriana',
    address: row.address ?? '',
    dob: row.dob ?? '',
    gender: row.gender ?? 'Masculino',
    status: row.status ?? 'ACTIVO',
  };
}

export function mapCourseRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    instructorId: row.instructor_id,
    instructorName: row.instructor_name ?? '',
    description: row.description ?? '',
    cover: !row.cover ? DEFAULT_COVER : row.cover,
    status: row.status,
    pendingAction: row.pending_action ?? null,
    modules: Array.isArray(row.modules) ? row.modules : [],
  };
}

export function mapEnrollmentRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    courseId: row.course_id,
    progress: row.progress ?? 0,
    completed: Boolean(row.completed),
    completedLessons: Array.isArray(row.completed_lessons) ? row.completed_lessons : [],
    scores: row.scores && typeof row.scores === 'object' ? row.scores : {},
  };
}

export function mapNotificationRow(row) {
  if (!row) return null;
  const formattedCreatedAt = row.created_at ? formatNotificationDate(row.created_at) : '';
  const fallbackDate = row.date_label && row.date_label !== 'Ahora' ? row.date_label : '';
  return {
    id: row.id,
    userId: row.user_id,
    text: row.text,
    date: formattedCreatedAt || fallbackDate || formatNotificationDate(new Date()),
  };
}

function assertClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado.');
  }
  return supabase;
}

export async function fetchProfile(userId) {
  const client = assertClient();
  const { data, error } = await client.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return mapProfileRow(data);
}

export async function fetchPlatformData(userId) {
  const client = assertClient();
  const [profilesRes, coursesRes, enrollmentsRes, notificationsRes] = await Promise.all([
    client.from('profiles').select('*').order('name', { ascending: true }),
    client.from('courses').select('*').order('created_at', { ascending: false }),
    client.from('enrollments').select('*'),
    client.from('notifications').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
  ]);

  if (profilesRes.error) throw profilesRes.error;
  if (coursesRes.error) throw coursesRes.error;
  if (enrollmentsRes.error) throw enrollmentsRes.error;
  if (notificationsRes.error) throw notificationsRes.error;

  return {
    users: (profilesRes.data ?? []).map(mapProfileRow),
    courses: (coursesRes.data ?? []).map(mapCourseRow),
    enrollments: (enrollmentsRes.data ?? []).map(mapEnrollmentRow),
    notifications: (notificationsRes.data ?? []).map(mapNotificationRow),
  };
}

export async function updateProfileRow(userId, changes) {
  const client = assertClient();
  const payload = {};
  if ('name' in changes) payload.name = changes.name;
  if ('phone' in changes) payload.phone = changes.phone;
  if ('country' in changes) payload.country = changes.country;
  if ('nationality' in changes) payload.nationality = changes.nationality;
  if ('address' in changes) payload.address = changes.address;
  if ('dob' in changes) payload.dob = changes.dob;
  if ('gender' in changes) payload.gender = changes.gender;
  if ('role' in changes) payload.role = changes.role;
  if ('status' in changes) payload.status = changes.status;

  const { data, error } = await client.from('profiles').update(payload).eq('id', userId).select('*').single();
  if (error) throw error;
  return mapProfileRow(data);
}

export async function createPlatformUser(userData) {
  if (userData.role === 'admin') {
    throw new Error('No está permitido crear usuarios administradores.');
  }
  const client = assertClient();
  const authClient = createEphemeralAuthClient();
  if (!authClient) throw new Error('Supabase no está configurado.');

  const { data: authData, error: authError } = await authClient.auth.signUp({
    email: userData.email,
    password: userData.password,
    options: {
      data: {
        name: userData.name,
        phone: userData.phone,
        dni: userData.dni,
        country: userData.country,
        nationality: userData.nationality,
        address: userData.address,
        dob: userData.dob,
        gender: userData.gender,
      },
    },
  });

  if (authError) throw authError;

  const createdAuthUser = authData?.user;
  if (!createdAuthUser) {
    throw new Error('No se pudo crear el usuario en Supabase Auth.');
  }
  // Cuando el correo ya existe y la confirmación está activa, Supabase devuelve identities vacío
  if (Array.isArray(createdAuthUser.identities) && createdAuthUser.identities.length === 0) {
    throw new Error('Ya existe un usuario registrado con ese correo institucional.');
  }

  const profilePayload = {
    name: userData.name,
    role: userData.role,
    phone: userData.phone,
    dni: userData.dni,
    country: userData.country,
    nationality: userData.nationality,
    address: userData.address,
    dob: userData.dob,
    gender: userData.gender,
    status: 'ACTIVO',
  };

  const { data: profileData, error: profileError } = await client
    .from('profiles')
    .update(profilePayload)
    .eq('id', createdAuthUser.id)
    .select('*')
    .single();

  if (profileError) throw profileError;
  return mapProfileRow(profileData);
}

export async function deletePlatformUser(userId) {
  const client = assertClient();
  const { error } = await client.rpc('admin_delete_user', { target_user_id: userId });
  if (error) throw error;
}

function isMissingRpc(error, functionName) {
  const message = `${error?.message || ''} ${error?.details || ''} ${error?.hint || ''}`;
  return error?.code === 'PGRST202'
    || error?.code === '42883'
    || message.includes(functionName);
}

export async function notifyAdminsInDatabase(message) {
  const client = assertClient();
  const { data, error } = await client.rpc('notify_admins', { message });
  if (error) {
    const wrapped = new Error(error.message || 'No se pudo notificar a los administradores.');
    wrapped.missingRpc = isMissingRpc(error, 'notify_admins');
    throw wrapped;
  }
  return data;
}

export async function fetchNotificationsForUser(userId) {
  const client = assertClient();
  const { data, error } = await client
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapNotificationRow);
}

export async function fetchAdminIds() {
  const client = assertClient();
  const { data: rpcData, error: rpcError } = await client.rpc('get_admin_ids');
  if (!rpcError && Array.isArray(rpcData)) {
    return rpcData.map((row) => (typeof row === 'string' ? row : row.id)).filter(Boolean);
  }

  const { data, error } = await client
    .from('profiles')
    .select('id')
    .eq('role', 'admin')
    .eq('status', 'ACTIVO');
  if (error) throw error;
  return (data ?? []).map((row) => row.id).filter(Boolean);
}

export async function upsertCourseRow(course) {
  const client = assertClient();
  const payload = {
    id: course.id,
    title: course.title,
    category: course.category,
    instructor_id: course.instructorId,
    instructor_name: course.instructorName,
    description: course.description,
    cover: course.cover || DEFAULT_COVER,
    status: course.status,
    pending_action: course.pendingAction ?? null,
    modules: course.modules ?? [],
  };

  const { data, error } = await client.from('courses').upsert(payload, { onConflict: 'id' }).select('*').single();
  if (error) {
    if (error.code === '23505') {
      throw new Error('Ya existe un curso con ese nombre.');
    }
    throw error;
  }
  return mapCourseRow(data);
}

export async function deleteCourseRow(courseId) {
  const client = assertClient();
  const { error } = await client.from('courses').delete().eq('id', courseId);
  if (error) throw error;
}

export async function patchCourseRow(courseId, changes) {
  const client = assertClient();
  const payload = {};
  if ('status' in changes) payload.status = changes.status;
  if ('pendingAction' in changes) payload.pending_action = changes.pendingAction;
  if ('title' in changes) payload.title = changes.title;
  if ('category' in changes) payload.category = changes.category;
  if ('description' in changes) payload.description = changes.description;
  if ('modules' in changes) payload.modules = changes.modules;

  const { data, error } = await client.from('courses').update(payload).eq('id', courseId).select('*').single();
  if (error) throw error;
  return mapCourseRow(data);
}

export async function insertEnrollmentRow(enrollment) {
  const client = assertClient();
  const payload = {
    user_id: enrollment.userId,
    course_id: enrollment.courseId,
    progress: enrollment.progress ?? 0,
    completed: Boolean(enrollment.completed),
    completed_lessons: enrollment.completedLessons ?? [],
    scores: enrollment.scores ?? {},
  };

  const { data, error } = await client
    .from('enrollments')
    .upsert(payload, { onConflict: 'user_id,course_id' })
    .select('*')
    .single();
  if (error) throw error;
  return mapEnrollmentRow(data);
}

export async function updateEnrollmentRow(userId, courseId, changes) {
  const client = assertClient();
  const payload = {};
  if ('progress' in changes) payload.progress = changes.progress;
  if ('completed' in changes) payload.completed = changes.completed;
  if ('completedLessons' in changes) payload.completed_lessons = changes.completedLessons;
  if ('scores' in changes) payload.scores = changes.scores;

  const { data, error } = await client
    .from('enrollments')
    .update(payload)
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .select('*')
    .single();
  if (error) throw error;
  return mapEnrollmentRow(data);
}

export async function insertNotificationRow(userId, text, dateLabel = formatNotificationDate(new Date())) {
  const client = assertClient();
  const { data: sessionData } = await client.auth.getSession();
  const authUserId = sessionData?.session?.user?.id;
  const isSelf = authUserId && authUserId === userId;

  if (isSelf) {
    const { data, error } = await client
      .from('notifications')
      .insert({ user_id: userId, text, date_label: dateLabel })
      .select('*')
      .single();
    if (error) throw error;
    return mapNotificationRow(data);
  }

  const { error } = await client
    .from('notifications')
    .insert({ user_id: userId, text, date_label: dateLabel });
  if (error) throw error;

  return {
    id: crypto.randomUUID(),
    userId,
    text,
    date: dateLabel,
  };
}

export async function clearNotificationsForUser(userId) {
  const client = assertClient();
  const { error } = await client.from('notifications').delete().eq('user_id', userId);
  if (error) throw error;
}