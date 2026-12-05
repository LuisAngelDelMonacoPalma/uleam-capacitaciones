import { describe, expect, it } from 'vitest';
import {
  MAX_COVER_SIZE_BYTES,
  MAX_FILE_SIZE_BYTES,
  formatFileSize,
  getResourceMeta,
  sanitizeFileName,
  validateCoverFile,
  validateExternalUrl,
  validateResourceFile,
  validateVideoFile,
} from './files';

describe('validateCoverFile', () => {
  it('acepta imágenes JPG, PNG y WebP dentro del límite', () => {
    expect(validateCoverFile({ name: 'portada.jpg', type: 'image/jpeg', size: 1000 })).toBe('');
    expect(validateCoverFile({ name: 'portada.png', type: 'image/png', size: 1000 })).toBe('');
    expect(validateCoverFile({ name: 'portada.webp', type: 'image/webp', size: 1000 })).toBe('');
  });

  it('rechaza formatos inválidos o portadas mayores a 10 MB', () => {
    expect(validateCoverFile({ name: 'doc.pdf', type: 'application/pdf', size: 1000 })).toBeTruthy();
    expect(validateCoverFile({ name: 'big.png', type: 'image/png', size: MAX_COVER_SIZE_BYTES + 1 })).toBeTruthy();
  });
});

describe('validateVideoFile', () => {
  it('acepta videos válidos dentro del límite', () => {
    expect(validateVideoFile({ name: 'clase1.mp4', type: 'video/mp4', size: 1024 * 1024 })).toBe('');
    expect(validateVideoFile({ name: 'demo.webm', type: 'video/webm', size: 5000 })).toBe('');
    expect(validateVideoFile({ name: 'grabacion.mov', type: '', size: 5000 })).toBe('');
  });

  it('rechaza formatos no válidos o archivos mayores a 50 MB', () => {
    expect(validateVideoFile(null)).toBeTruthy();
    expect(validateVideoFile({ name: 'documento.pdf', type: 'application/pdf', size: 1000 })).toBeTruthy();
    expect(validateVideoFile({ name: 'pesado.mp4', type: 'video/mp4', size: MAX_FILE_SIZE_BYTES + 1 })).toBeTruthy();
  });
});

describe('validateResourceFile', () => {
  it('acepta Word, Excel, PDF, JPG y PNG', () => {
    [
      { name: 'guia.pdf', type: 'application/pdf', size: 1000 },
      { name: 'tarea.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: 1000 },
      { name: 'tarea.doc', type: 'application/msword', size: 1000 },
      { name: 'datos.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', size: 1000 },
      { name: 'datos.xls', type: 'application/vnd.ms-excel', size: 1000 },
      { name: 'foto.jpg', type: 'image/jpeg', size: 1000 },
      { name: 'diagrama.png', type: 'image/png', size: 1000 },
    ].forEach((file) => expect(validateResourceFile(file)).toBe(''));
  });

  it('rechaza ejecutables, videos o archivos mayores a 50 MB', () => {
    expect(validateResourceFile({ name: 'script.exe', type: 'application/x-msdownload', size: 1000 })).toBeTruthy();
    expect(validateResourceFile({ name: 'video.mp4', type: 'video/mp4', size: 1000 })).toBeTruthy();
    expect(validateResourceFile({ name: 'archivo.pdf', type: 'application/pdf', size: MAX_FILE_SIZE_BYTES + 1 })).toBeTruthy();
  });
});

describe('validateExternalUrl', () => {
  it('acepta enlaces http y https válidos', () => {
    expect(validateExternalUrl('https://drive.google.com/drive/folders/abc123')).toBe('');
    expect(validateExternalUrl('http://recursos.uleam.edu.ec/manual')).toBe('');
  });

  it('rechaza URLs vacías o protocolos inseguros', () => {
    expect(validateExternalUrl('')).toBeTruthy();
    expect(validateExternalUrl('javascript:alert(1)')).toBeTruthy();
    expect(validateExternalUrl('no-es-una-url')).toBeTruthy();
  });
});

describe('utilidades de archivos', () => {
  it('limpia nombres de archivo y formatea tamaños', () => {
    expect(sanitizeFileName('Guía Práctica #1.pdf')).toBe('Guia_Practica__1.pdf');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });

  it('identifica el tipo de recurso correctamente', () => {
    expect(getResourceMeta({ resourceKind: 'link', externalUrl: 'https://drive.google.com' }).isLink).toBe(true);
    expect(getResourceMeta({ fileName: 'manual.pdf', mimeType: 'application/pdf' }).isPdf).toBe(true);
    expect(getResourceMeta({ fileName: 'foto.png', mimeType: 'image/png' }).isImage).toBe(true);
    expect(getResourceMeta({ fileName: 'hoja.xlsx' }).label).toBe('Excel');
    expect(getResourceMeta({ fileName: 'guia.docx' }).label).toBe('Word');
  });
});
