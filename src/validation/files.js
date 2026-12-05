export const MAX_FILE_SIZE_MB = 50;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
export const MAX_COVER_SIZE_MB = 10;
export const MAX_COVER_SIZE_BYTES = MAX_COVER_SIZE_MB * 1024 * 1024;

export const COVER_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const COVER_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const COVER_ACCEPT = [...COVER_MIME_TYPES, ...COVER_EXTENSIONS].join(',');

export const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.ogg', '.mov'];
export const VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'];
export const VIDEO_ACCEPT = [...VIDEO_MIME_TYPES, ...VIDEO_EXTENSIONS].join(',');

export const RESOURCE_EXTENSIONS = ['.doc', '.docx', '.xls', '.xlsx', '.pdf', '.jpg', '.jpeg', '.png'];
export const RESOURCE_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/png',
];
export const RESOURCE_ACCEPT = [...RESOURCE_MIME_TYPES, ...RESOURCE_EXTENSIONS].join(',');

function getExtension(fileName = '') {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx).toLowerCase() : '';
}

export function validateCoverFile(file) {
  if (!file) return 'Selecciona una imagen de portada.';
  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  const validExt = COVER_EXTENSIONS.includes(ext);
  const validMime = !mime || mime === 'application/octet-stream' || COVER_MIME_TYPES.includes(mime);

  if (!validExt || !validMime) {
    return 'Formato no permitido para portada. Usa JPG, PNG o WebP.';
  }
  if (file.size > MAX_COVER_SIZE_BYTES) {
    return `La imagen supera el límite de ${MAX_COVER_SIZE_MB} MB.`;
  }
  return '';
}

export function validateVideoFile(file) {
  if (!file) return 'Selecciona un archivo de video.';
  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  const validExt = VIDEO_EXTENSIONS.includes(ext);
  const validMime = !mime || mime === 'application/octet-stream' || VIDEO_MIME_TYPES.includes(mime);

  if (!validExt || !validMime) {
    return 'Formato no permitido. Usa MP4, WebM, OGG o MOV.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `El video supera el límite de ${MAX_FILE_SIZE_MB} MB (plan gratis). Súbelo a Google Drive y agrégalo como enlace en Recursos.`;
  }
  return '';
}

export function validateResourceFile(file) {
  if (!file) return 'Selecciona un archivo para subir.';
  const ext = getExtension(file.name);
  const mime = (file.type || '').toLowerCase();
  const validExt = RESOURCE_EXTENSIONS.includes(ext);
  const validMime = !mime || mime === 'application/octet-stream' || RESOURCE_MIME_TYPES.includes(mime);

  if (!validExt || !validMime) {
    return 'Formato no permitido. Solo se aceptan archivos Word (.doc, .docx), Excel (.xls, .xlsx), PDF, JPG y PNG.';
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `El archivo supera el límite de ${MAX_FILE_SIZE_MB} MB (plan gratis). Usa la opción de enlace web externo (ej. Google Drive).`;
  }
  return '';
}

export function validateExternalUrl(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return 'Ingresa un enlace web.';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'El enlace debe comenzar con https:// o http://';
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return 'Ingresa una dirección web válida (ej. https://drive.google.com/...).';
    }
    return '';
  } catch {
    return 'Ingresa una dirección web válida (ej. https://drive.google.com/...).';
  }
}

export function sanitizeFileName(fileName = 'archivo') {
  return fileName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getResourceMeta(item) {
  if (!item) return { icon: 'fa-file-arrow-down', label: 'Archivo', isImage: false, isPdf: false, isLink: false };
  if (item.resourceKind === 'link' || item.externalUrl) {
    return { icon: 'fa-arrow-up-right-from-square', label: 'Enlace web', isImage: false, isPdf: false, isLink: true };
  }
  const name = (item.fileName || item.title || '').toLowerCase();
  const mime = (item.mimeType || '').toLowerCase();

  if (mime === 'application/pdf' || name.endsWith('.pdf')) {
    return { icon: 'fa-file-pdf', label: 'PDF', isImage: false, isPdf: true, isLink: false };
  }
  if (mime.includes('word') || name.endsWith('.doc') || name.endsWith('.docx')) {
    return { icon: 'fa-file-word', label: 'Word', isImage: false, isPdf: false, isLink: false };
  }
  if (mime.includes('excel') || mime.includes('spreadsheet') || name.endsWith('.xls') || name.endsWith('.xlsx')) {
    return { icon: 'fa-file-excel', label: 'Excel', isImage: false, isPdf: false, isLink: false };
  }
  if (mime.startsWith('image/') || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png')) {
    return { icon: 'fa-file-image', label: 'Imagen', isImage: true, isPdf: false, isLink: false };
  }
  return { icon: 'fa-file-arrow-down', label: 'Archivo', isImage: false, isPdf: false, isLink: false };
}
