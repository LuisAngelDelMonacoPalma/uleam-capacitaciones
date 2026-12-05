import { sanitizeFileName } from '../validation/files';
import { isSupabaseConfigured, supabase } from './supabase';

export const VIDEOS_BUCKET = 'course-videos';
export const RESOURCES_BUCKET = 'course-resources';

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

export async function removeCourseFile(bucket, filePath) {
  if (!isSupabaseConfigured || !supabase || !filePath) return;
  const { error } = await supabase.storage.from(bucket).remove([filePath]);
  if (error) {
    console.warn(`No se pudo eliminar el archivo "${filePath}" de ${bucket}:`, error.message);
  }
}
