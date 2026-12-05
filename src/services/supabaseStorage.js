import { sanitizeFileName } from '../validation/files';
import { isSupabaseConfigured, supabase } from './supabase';

export const VIDEOS_BUCKET = 'course-videos';
export const RESOURCES_BUCKET = 'course-resources';
export const COVERS_BUCKET = 'course-covers';

export async function uploadCourseFile({ bucket, courseId, file }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase no está configurado. Revisa las variables de entorno (.env).');
  }

  const safeName = sanitizeFileName(file.name);
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const filePath = `${courseId}/${unique}-${safeName}`;

  const { error } = await supabase.storage.from(bucket).upload(filePath, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || undefined,
  });

  if (error) {
    throw new Error(`No se pudo subir el archivo: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

  return {
    filePath,
    publicUrl: data.publicUrl,
    fileName: file.name,
    mimeType: file.type || '',
    fileSize: file.size,
  };
}

export function extractStoragePath(publicUrl, bucket) {
  if (!publicUrl || typeof publicUrl !== 'string') return '';
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return '';
  return decodeURIComponent(publicUrl.slice(idx + marker.length).split('?')[0]);
}

export async function removeCourseFile(bucket, filePath) {
  if (!isSupabaseConfigured || !supabase || !filePath) return;
  const { error } = await supabase.storage.from(bucket).remove([filePath]);
  if (error) {
    console.warn(`No se pudo eliminar el archivo "${filePath}" de ${bucket}:`, error.message);
  }
}

export async function cleanupCourseStorage(course) {
  if (!course) return;
  const tasks = [];
  const coverPath = extractStoragePath(course.cover, COVERS_BUCKET);
  if (coverPath) tasks.push(removeCourseFile(COVERS_BUCKET, coverPath));

  (course.modules ?? []).forEach((module) => {
    (module.items ?? []).forEach((item) => {
      if (!item?.filePath) return;
      const bucket = item.type === 'leccion' ? VIDEOS_BUCKET : RESOURCES_BUCKET;
      tasks.push(removeCourseFile(bucket, item.filePath));
    });
  });

  await Promise.allSettled(tasks);
}
