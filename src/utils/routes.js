// Pantalla de inicio de cada rol
export function homePathFor(role) {
  if (role === 'estudiante') return '/student/mis-cursos';
  if (role === 'instructor') return '/instructor';
  if (role === 'admin') return '/admin';
  return '/login';
}
