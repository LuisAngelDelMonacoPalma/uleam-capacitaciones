import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CreateUserModal from '../../components/CreateUserModal';
import ProfileModal from '../../components/ProfileModal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { isCourseCompleted } from '../../utils/progress';

function CourseActions({ course }) {
  const { approveCourse, confirmDisableCourse, disableCourse } = useApp();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const button = 'text-xs px-3 py-1 rounded font-bold disabled:opacity-50';

  const runAction = async (fn, msg) => {
    setBusy(true);
    try {
      await fn();
      if (msg) showToast(msg);
    } catch (error) {
      showToast(error?.message || 'No se pudo actualizar el curso.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (course.status === 'PENDIENTE') {
    return (
      <button type="button" disabled={busy} onClick={() => runAction(() => approveCourse(course.id), 'Publicación aprobada.')} className={`bg-uleam-green hover:bg-uleam-greenHover text-white ${button}`}>
        Aprobar Publicación
      </button>
    );
  }
  if (course.pendingAction === 'DESHABILITACION') {
    return (
      <button type="button" disabled={busy} onClick={() => runAction(() => confirmDisableCourse(course.id), 'Curso deshabilitado.')} className={`bg-red-800 hover:bg-red-900 text-white ${button}`}>
        Aprobar Deshabilitación
      </button>
    );
  }
  if (course.status === 'PUBLICADO') {
    return (
      <button type="button" disabled={busy} onClick={() => runAction(() => disableCourse(course.id), 'Curso deshabilitado.')} className={`border border-red-600 text-red-600 hover:bg-red-50 ${button}`}>
        Deshabilitar
      </button>
    );
  }
  if (course.status === 'DESHABILITADO') {
    return (
      <button type="button" disabled={busy} onClick={() => runAction(() => approveCourse(course.id), 'Curso rehabilitado.')} className={`bg-uleam-green hover:bg-uleam-greenHover text-white ${button}`}>
        Rehabilitar
      </button>
    );
  }
  return null;
}

export default function AdminDashboard() {
  const { currentUser, users, courses, enrollments } = useApp();
  const navigate = useNavigate();
  const [courseSearch, setCourseSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [profileUserId, setProfileUserId] = useState(null);
  const [showCreateUser, setShowCreateUser] = useState(false);

  const completedCount = enrollments.filter((enrollment) => {
    const course = courses.find((c) => c.id === enrollment.courseId);
    return course && isCourseCompleted(course, enrollment);
  }).length;

  const courseText = courseSearch.trim().toLowerCase();
  const filteredCourses = courses.filter(
    (course) => course.title.toLowerCase().includes(courseText) && (courseFilter === 'ALL' || course.status === courseFilter),
  );

  const userText = userSearch.trim().toLowerCase();
  const filteredUsers = users.filter((user) => user.name.toLowerCase().includes(userText) || user.email.toLowerCase().includes(userText));

  const myCourses = courses.filter((course) => course.instructorId === currentUser.id);

  return (
    <section className="space-y-8">
      {/* Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        {[
          ['Usuarios Activos', users.filter((u) => u.status === 'ACTIVO').length],
          ['Cursos Publicados', courses.filter((c) => c.status === 'PUBLICADO').length],
          ['Certificados Emitidos', completedCount],
        ].map(([label, value]) => (
          <div key={label} className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 text-center">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">{label}</p>
            <p className="text-3xl font-extrabold text-uleam-red mt-1">{value}</p>
          </div>
        ))}
      </div>

      {/* Cursos de la plataforma */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h3 className="text-lg font-bold text-gray-800">Cursos en la plataforma</h3>
          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <input type="search" value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="Buscar curso..." aria-label="Buscar curso" className="px-3 py-1.5 border rounded-lg text-sm w-full sm:w-64" />
            <select value={courseFilter} onChange={(event) => setCourseFilter(event.target.value)} aria-label="Filtrar por estado" className="px-3 py-1.5 border rounded-lg text-sm bg-white">
              <option value="ALL">Todos los estados</option>
              <option value="PUBLICADO">Publicados</option>
              <option value="PENDIENTE">Pendientes de Aprobación</option>
              <option value="DESHABILITADO">Deshabilitados</option>
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {filteredCourses.length === 0 && <p className="text-center py-4 text-xs text-gray-400">No se encontraron cursos.</p>}
          {filteredCourses.map((course) => (
            <div key={course.id} className="p-3 border rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-gray-50">
              <div>
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-sm text-gray-800">{course.title}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-gray-100">{course.status}</span>
                </div>
                <p className="text-xs text-gray-500">Docente: {course.instructorName || 'ULEAM'} | Categoría: {course.category}</p>
              </div>
              <div className="flex items-center space-x-2">
                <button type="button" onClick={() => navigate(`/course/${course.id}`)} className="border text-gray-700 hover:bg-gray-100 text-xs px-3 py-1 rounded font-bold">Ver detalles</button>
                <button type="button" onClick={() => navigate(`/editor/${course.id}`)} className="bg-uleam-red text-white text-xs px-3 py-1 rounded font-bold">Editar</button>
                <CourseActions course={course} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Usuarios */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <h3 className="text-lg font-bold text-gray-800">Usuarios</h3>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <input type="search" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Buscar usuario..." aria-label="Buscar usuario" className="px-3 py-1.5 border rounded-lg text-sm w-full sm:w-64" />
            <button
              type="button"
              onClick={() => setShowCreateUser(true)}
              className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow flex items-center justify-center gap-1.5 shrink-0"
            >
              <i className="fa-solid fa-user-plus"></i> Crear usuario
            </button>
          </div>
        </div>
        <div className="divide-y divide-gray-100">
          {filteredUsers.length === 0 && <p className="text-center py-4 text-xs text-gray-400">No se encontraron usuarios.</p>}
          {filteredUsers.map((user) => (
            <div key={user.id} className="py-3 flex justify-between items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-bold text-sm text-gray-800">{user.name}</p>
                  {user.status !== 'ACTIVO' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">{user.status}</span>
                  )}
                </div>
                <p className="text-xs text-gray-500">{user.role.toUpperCase()} - {user.email}</p>
              </div>
              <button type="button" onClick={() => setProfileUserId(user.id)} className="bg-uleam-red hover:bg-uleam-redHover text-white text-xs px-3 py-1.5 rounded font-bold shadow shrink-0">
                Ver / Editar perfil
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Cursos propios del administrador */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 className="text-lg font-bold text-gray-800">Mis cursos (Administrador)</h3>
          <button type="button" onClick={() => navigate('/editor')} className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow">
            <i className="fa-solid fa-plus"></i> Crear nuevo curso
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myCourses.length === 0 && <p className="col-span-full text-center py-4 text-xs text-gray-400">Aún no has creado cursos.</p>}
          {myCourses.map((course) => (
            <div key={course.id} className="p-3 border rounded-lg flex justify-between items-center bg-gray-50">
              <div>
                <p className="font-bold text-sm text-gray-800">{course.title}</p>
                <p className="text-xs text-gray-500">{course.status}</p>
              </div>
              <button type="button" onClick={() => navigate(`/editor/${course.id}`)} className="bg-uleam-red text-white text-xs px-3 py-1 rounded font-bold">Editar</button>
            </div>
          ))}
        </div>
      </div>

      {profileUserId && <ProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}
      {showCreateUser && <CreateUserModal onClose={() => setShowCreateUser(false)} />}
    </section>
  );
}
