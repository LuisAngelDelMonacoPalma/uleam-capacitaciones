import { jsPDF } from 'jspdf';

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function certificateFilename(course, student) {
  const courseSlug = slugify(course?.title) || 'curso';
  const studentSlug = slugify(student?.name) || 'estudiante';
  return `certificado-${courseSlug}-${studentSlug}.pdf`;
}

export function createCertificatePdf({ course, student, issuedAt = new Date() }) {
  if (!course || !student) {
    throw new Error('Faltan los datos del curso o del estudiante para emitir el certificado.');
  }
  if (course.status === 'EN_EDICION') {
    throw new Error('No se puede generar el certificado mientras el curso se encuentre en edición.');
  }

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const centerX = pageWidth / 2;

  // Marcos decorativos
  doc.setDrawColor(185, 28, 28);
  doc.setLineWidth(1.4);
  doc.rect(10, 10, pageWidth - 20, pageHeight - 20);

  doc.setDrawColor(209, 213, 219);
  doc.setLineWidth(0.5);
  doc.rect(14, 14, pageWidth - 28, pageHeight - 28);

  // Encabezado institucional
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(185, 28, 28);
  doc.text('UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ', centerX, 32, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text('PLATAFORMA DE CAPACITACIONES EN LÍNEA', centerX, 39, { align: 'center' });

  doc.setDrawColor(185, 28, 28);
  doc.setLineWidth(0.6);
  doc.line(centerX - 45, 44, centerX + 45, 44);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(31, 41, 55);
  doc.text('CERTIFICADO DE APROBACIÓN', centerX, 58, { align: 'center' });

  // Datos del estudiante
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(75, 85, 99);
  doc.text('Se otorga el presente certificado a:', centerX, 74, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(17, 24, 39);
  const studentLines = doc.splitTextToSize(student.name || 'Estudiante', pageWidth - 60);
  doc.text(studentLines, centerX, 88, { align: 'center' });

  const afterStudentY = 88 + (studentLines.length - 1) * 9;
  const studentMeta = [
    student.dni ? `C.I.: ${student.dni}` : '',
    student.email ? `Correo: ${student.email}` : '',
  ]
    .filter(Boolean)
    .join('   ·   ');
  if (studentMeta) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(107, 114, 128);
    doc.text(studentMeta, centerX, afterStudentY + 8, { align: 'center' });
  }

  // Datos del curso
  const courseIntroY = afterStudentY + 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(75, 85, 99);
  doc.text('Por haber completado y aprobado satisfactoriamente el curso:', centerX, courseIntroY, {
    align: 'center',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(185, 28, 28);
  const courseLines = doc.splitTextToSize(course.title || 'Curso de Capacitación', pageWidth - 60);
  doc.text(courseLines, centerX, courseIntroY + 12, { align: 'center' });

  const afterCourseY = courseIntroY + 12 + (courseLines.length - 1) * 7;
  const moduleCount = course.modules?.length ?? 0;
  const courseMeta = [
    course.category ? `Categoría: ${course.category}` : '',
    `Módulos completados: ${moduleCount}`,
  ]
    .filter(Boolean)
    .join('   ·   ');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(107, 114, 128);
  doc.text(courseMeta, centerX, afterCourseY + 8, { align: 'center' });

  // Pie de certificado: instructor y fecha
  const footerY = pageHeight - 36;
  const leftX = 72;
  const rightX = pageWidth - 72;

  doc.setDrawColor(156, 163, 175);
  doc.setLineWidth(0.4);
  doc.line(leftX - 38, footerY, leftX + 38, footerY);
  doc.line(rightX - 38, footerY, rightX + 38, footerY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text(course.instructorName || 'Docente ULEAM', leftX, footerY + 6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text('Instructor del Curso', leftX, footerY + 11, { align: 'center' });

  const formattedDate = issuedAt.toLocaleDateString('es-EC', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text(formattedDate, rightX, footerY + 6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(107, 114, 128);
  doc.text('Fecha de emisión', rightX, footerY + 11, { align: 'center' });

  return doc;
}

export function downloadCertificatePdf({ course, student }) {
  const doc = createCertificatePdf({ course, student });
  doc.save(certificateFilename(course, student));
}
