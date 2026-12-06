import { describe, expect, it } from 'vitest';
import { certificateFilename, createCertificatePdf } from './certificate';

const baseCourse = {
  id: 'c1',
  title: 'Introducción a Python',
  category: 'Programación',
  instructorName: 'Luis Del Mónaco',
  status: 'PUBLICADO',
  modules: [{ id: 'm1', title: 'Módulo 1', items: [] }],
};

const baseStudent = {
  id: 'u1',
  name: 'María Pérez',
  dni: '1314745769',
  email: 'maria@uleam.edu.ec',
};

describe('certificate', () => {
  it('genera un nombre de archivo legible sin tildes ni caracteres especiales', () => {
    expect(certificateFilename(baseCourse, baseStudent)).toBe(
      'certificado-introduccion-a-python-maria-perez.pdf',
    );
  });

  it('genera un documento PDF válido cuando el curso está publicado', () => {
    const doc = createCertificatePdf({
      course: baseCourse,
      student: baseStudent,
      issuedAt: new Date('2026-12-06T12:00:00Z'),
    });
    const output = doc.output();
    expect(output.startsWith('%PDF-')).toBe(true);
    expect(doc.getNumberOfPages()).toBe(1);
  });

  it('no permite generar el certificado si el curso está en estado EN_EDICION', () => {
    expect(() =>
      createCertificatePdf({
        course: { ...baseCourse, status: 'EN_EDICION' },
        student: baseStudent,
      }),
    ).toThrow(/en edición/i);
  });
});
