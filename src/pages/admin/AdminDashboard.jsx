import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CreateUserModal from '../../components/CreateUserModal';
import Modal from '../../components/Modal';
import ProfileModal from '../../components/ProfileModal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { courseCover } from '../../utils/cover';
import { isCourseCompleted } from '../../utils/progress';
import { USER_ROLES } from '../../validation/schemas';

const DRAFT_BADGE = {
  BORRADOR: ['bg-gray-100 text-gray-600', 'Borrador'],
  EN_EDICION: ['bg-blue-100 text-blue-700', 'En Edición'],
};

function DeleteUserModal({ user, onCancel, onConfirm, deleting }) {
  return (
    <Modal onClose={deleting ? undefined : onCancel} labelledBy="delete-user-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-gray-200">
        <div className="w-12 h-12 rounded-full bg-red-100 text-uleam-red flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-user-xmark"></i>
        </div>
        <h3 id="delete-user-title" className="text-lg font-bold text-gray-800">¿Eliminar usuario?</h3>
        <div className="text-xs text-gray-600 space-y-1">
          <p>
            Se eliminará permanentemente la cuenta de <strong>{user.name}</strong> ({user.email}).
          </p>
          <p className="text-gray-500">También se eliminarán sus inscripciones, progreso y notificaciones.</p>
        </div>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white rounded-lg text-xs font-bold shadow disabled:opacity-60"
          >
            {deleting ? 'Eliminando...' : 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function DeleteDraftModal({ course, onCancel, onConfirm, deleting }) {
  return (
    <Modal onClose={deleting ? undefined : onCancel} labelledBy="admin-delete-draft-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-gray-200">
        <div className="w-12 h-12 rounded-full bg-red-100 text-uleam-red flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-trash-can"></i>
        </div>
        <h3 id="admin-delete-draft-title" className="text-lg font-bold text-gray-800">¿Eliminar borrador?</h3>
        <p className="text-xs text-gray-600">
          Se eliminará permanentemente el borrador <strong>{course.title}</strong> y sus archivos adjuntos.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button type="button" disabled={deleting} onClick={onCancel} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 disabled:opacity-50">
            Cancelar
          </button>
          <button type="button" disabled={deleting} onClick={onConfirm} className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white rounded-lg text-xs font-bold shadow disabled:opacity-60">
            {deleting ? 'Eliminando...' : 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ConfirmDisableModal({ course, onCancel, onConfirm, disabling }) {
  return (
    <Modal onClose={disabling ? undefined : onCancel} labelledBy="confirm-disable-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-gray-200">
        <div className="w-12 h-12 rounded-full bg-red-100 text-uleam-red flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-ban"></i>
        </div>
        <h3 id="confirm-disable-title" className="text-lg font-bold text-gray-800">¿Deshabilitar curso?</h3>
        <p className="text-xs text-gray-600">
          El curso <strong>{course.title}</strong> dejará de estar disponible para estudiantes e instructores. Esta acción no se puede deshacer desde el catálogo.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button type="button" disabled={disabling} onClick={onCancel} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 disabled:opacity-50">
            Cancelar
          </button>
          <button type="button" disabled={disabling} onClick={onConfirm} className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white rounded-lg text-xs font-bold shadow disabled:opacity-60">
            {disabling ? 'Deshabilitando...' : 'Sí, deshabilitar'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ConfirmDeleteModal({ course, onCancel, onConfirm, deleting }) {
  return (
    <Modal onClose={deleting ? undefined : onCancel} labelledBy="confirm-delete-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-gray-200">
        <div className="w-12 h-12 rounded-full bg-red-100 text-uleam-red flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-trash-can"></i>
        </div>
        <h3 id="confirm-delete-title" className="text-lg font-bold text-gray-800">¿Eliminar curso?</h3>
        <p className="text-xs text-gray-600">
          Se eliminará permanentemente el curso <strong>{course.title}</strong>, sus módulos, elementos y archivos adjuntos.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button type="button" disabled={deleting} onClick={onCancel} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 disabled:opacity-50">
            Cancelar
          </button>
          <button type="button" disabled={deleting} onClick={onConfirm} className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white rounded-lg text-xs font-bold shadow disabled:opacity-60">
            {deleting ? 'Eliminando...' : 'Sí, eliminar'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function CourseActions({ course, onDeleteDraft, onDisable, onDelete }) {
  const { approveCourse, confirmDisableCourse, disableCourse, patchCourse } = useApp();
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

  if (course.status === 'BORRADOR') {
    return (
      <button type="button" onClick={() => onDeleteDraft(course)} className={`border border-red-600 text-red-600 hover:bg-red-50 ${button}`}>
        Eliminar borrador
      </button>
    );
  }
  if (course.status === 'PENDIENTE') {
    return (
      <>
        <button type="button" disabled={busy} onClick={() => runAction(() => approveCourse(course.id), 'Publicación aprobada.')} className={`bg-uleam-green hover:bg-uleam-greenHover text-white ${button}`}>
          Aprobar Publicación
        </button>
        <button type="button" disabled={busy} onClick={() => onDelete(course)} className={`border border-red-700 text-red-700 hover:bg-red-50 ${button}`}>
          Eliminar
        </button>
      </>
    );
  }
  if (course.status === 'PUBLICADO' || course.status === 'EN_EDICION') {
    return (
      <>
        {course.pendingAction === 'APROBACION_EDICION' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runAction(() => approveCourse(course.id), 'Edición aprobada y curso publicado.')}
            className={`bg-uleam-green hover:bg-uleam-greenHover text-white ${button}`}
          >
            Aprobar Edición
          </button>
        )}
        <button type="button" disabled={busy} onClick={() => onDisable(course)} className={`border border-red-600 text-red-600 hover:bg-red-50 ${button}`}>
          Deshabilitar
        </button>
        <button type="button" disabled={busy} onClick={() => onDelete(course)} className={`border border-red-700 text-red-700 hover:bg-red-50 ${button}`}>
          Eliminar
        </button>
      </>
    );
  }
  if (course.status === 'DESHABILITADO') {
    return (
      <>
        <button type="button" disabled={busy} onClick={() => runAction(() => approveCourse(course.id), 'Curso rehabilitado.')} className={`bg-uleam-green hover:bg-uleam-greenHover text-white ${button}`}>
          Rehabilitar
        </button>
        <button type="button" disabled={busy} onClick={() => onDelete(course)} className={`border border-red-700 text-red-700 hover:bg-red-50 ${button}`}>
          Eliminar
        </button>
      </>
    );
  }
  return null;
}

export default function AdminDashboard() {
  const { currentUser, users, courses, enrollments, deleteUser, deleteCourse, disableCourse } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [courseSearch, setCourseSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [draftSearch, setDraftSearch] = useState('');
  const [profileUserId, setProfileUserId] = useState(null);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [draftToDelete, setDraftToDelete] = useState(null);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [courseToDisable, setCourseToDisable] = useState(null);
  const [disablingCourse, setDisablingCourse] = useState(false);
  const [courseToDelete, setCourseToDelete] = useState(null);
  const [deletingCourse, setDeletingCourse] = useState(false);

  const completedCount = enrollments.filter((enrollment) => {
    const course = courses.find((c) => c.id === enrollment.courseId);
    return course && isCourseCompleted(course, enrollment);
  }).length;

  const courseText = courseSearch.trim().toLowerCase();
  const filteredCourses = courses.filter(
    (course) => course.title.toLowerCase().includes(courseText) && (courseFilter === 'ALL' || course.status === courseFilter),
  );

  const userText = userSearch.trim().toLowerCase();
  const filteredUsers = users.filter(
    (user) =>
      (userRoleFilter === 'ALL' || user.role === userRoleFilter) &&
      (user.name.toLowerCase().includes(userText) || user.email.toLowerCase().includes(userText)),
  );

  const myDrafts = courses.filter(
    (course) => course.instructorId === currentUser.id && (course.status === 'BORRADOR' || course.status === 'EN_EDICION'),
  );
  const draftText = draftSearch.trim().toLowerCase();
  const filteredDrafts = myDrafts.filter(
    (course) =>
      course.title.toLowerCase().includes(draftText) ||
      (course.description ?? '').toLowerCase().includes(draftText) ||
      (course.category ?? '').toLowerCase().includes(draftText),
  );

  const handleConfirmDeleteUser = async () => {
    if (!userToDelete) return;
    setDeletingUser(true);
    try {
      await deleteUser(userToDelete.id);
      showToast(`Usuario "${userToDelete.name}" eliminado correctamente.`);
      setUserToDelete(null);
    } catch (error) {
      showToast(error?.message || 'No se pudo eliminar el usuario.', 'error');
    } finally {
      setDeletingUser(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    if (!draftToDelete) return;
    setDeletingDraft(true);
    try {
      await deleteCourse(draftToDelete.id);
      showToast(`Borrador "${draftToDelete.title}" eliminado.`);
      setDraftToDelete(null);
    } catch (error) {
      showToast(error?.message || 'No se pudo eliminar el borrador.', 'error');
    } finally {
      setDeletingDraft(false);
    }
  };

  const handleConfirmDisable = async () => {
    if (!courseToDisable) return;
    setDisablingCourse(true);
    try {
      await disableCourse(courseToDisable.id);
      showToast(`Curso "${courseToDisable.title}" deshabilitado.`);
      setCourseToDisable(null);
    } catch (error) {
      showToast(error?.message || 'No se pudo deshabilitar el curso.', 'error');
    } finally {
      setDisablingCourse(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!courseToDelete) return;
    setDeletingCourse(true);
    try {
      await deleteCourse(courseToDelete.id);
      showToast(`Curso "${courseToDelete.title}" eliminado.`);
      setCourseToDelete(null);
    } catch (error) {
      showToast(error?.message || 'No se pudo eliminar el curso.', 'error');
    } finally {
      setDeletingCourse(false);
    }
  };

  return (
    <section className="space-y-8">
      {/* Indicadores */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          ['Usuarios Activos', users.filter((u) => u.status === 'ACTIVO').length],
          ['Usuarios Inactivos', users.filter((u) => u.status === 'INACTIVO').length],
          ['Certificados Emitidos', completedCount],
          ['Cursos Publicados', courses.filter((c) => c.status === 'PUBLICADO').length],
          ['Cursos en Edición', courses.filter((c) => c.status === 'EN_EDICION').length],
          ['Pendientes de Aprobación', courses.filter((c) => c.status === 'PENDIENTE').length],
          ['Borradores', courses.filter((c) => c.status === 'BORRADOR').length],
          ['Cursos Deshabilitados', courses.filter((c) => c.status === 'DESHABILITADO').length],
        ].map(([label, value]) => (
          <div key={label} className="bg-white p-5 rounded-xl shadow-sm border border-gray-200 text-center">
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
              <option value="EN_EDICION">En Edición</option>
              <option value="PENDIENTE">Pendientes de Aprobación</option>
              <option value="BORRADOR">Borradores</option>
              <option value="DESHABILITADO">Deshabilitados</option>
            </select>
          </div>
        </div>

        <div className="h-80 overflow-y-auto pr-2 space-y-3">
          {filteredCourses.length === 0 && <p className="text-center py-4 text-xs text-gray-400">No se encontraron cursos.</p>}
          {filteredCourses.map((course) => (
            <div key={course.id} className="p-3 border rounded-lg flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:bg-gray-50">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-gray-800">{course.title}</span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-gray-100">{course.status}</span>
                  {course.pendingAction === 'APROBACION_EDICION' && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                      Edición pendiente
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500">Docente: {course.instructorName || 'Sin asignar'} | Categoría: {course.category}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => navigate(`/course/${course.id}`)} className="border text-gray-700 hover:bg-gray-100 text-xs px-3 py-1 rounded font-bold">Ver detalles</button>
                <button type="button" onClick={() => navigate(`/editor/${course.id}`)} className="bg-uleam-red text-white text-xs px-3 py-1 rounded font-bold">Editar</button>
                <CourseActions course={course} onDeleteDraft={setDraftToDelete} onDisable={setCourseToDisable} onDelete={setCourseToDelete} />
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
            <select value={userRoleFilter} onChange={(event) => setUserRoleFilter(event.target.value)} aria-label="Filtrar por rol" className="px-3 py-1.5 border rounded-lg text-sm bg-white">
              <option value="ALL">Todos los roles</option>
              {USER_ROLES.map((role) => (
                <option key={role.value} value={role.value}>
                  {role.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowCreateUser(true)}
              className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow flex items-center justify-center gap-1.5 shrink-0"
            >
              <i className="fa-solid fa-user-plus"></i> Crear usuario
            </button>
          </div>
        </div>
        <div className="h-80 overflow-y-auto pr-2 divide-y divide-gray-100">
          {filteredUsers.length === 0 && <p className="text-center py-4 text-xs text-gray-400">No se encontraron usuarios.</p>}
          {filteredUsers.map((user) => {
            const isOtherAdmin = user.role === 'admin' && user.id !== currentUser.id;
            const canDelete = user.id !== currentUser.id && user.role !== 'admin';
            return (
              <div key={user.id} className="py-3 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm text-gray-800">{user.name}</p>
                    {user.status !== 'ACTIVO' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-700">{user.status}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">{user.role.toUpperCase()} - {user.email}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setProfileUserId(user.id)}
                    className={
                      isOtherAdmin
                        ? 'border border-gray-300 text-gray-700 hover:bg-gray-100 text-xs px-3 py-1.5 rounded font-bold'
                        : 'bg-uleam-red hover:bg-uleam-redHover text-white text-xs px-3 py-1.5 rounded font-bold shadow'
                    }
                  >
                    {isOtherAdmin ? 'Ver perfil' : 'Ver / Editar perfil'}
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setUserToDelete(user)}
                      className="border border-red-600 text-red-600 hover:bg-red-50 text-xs px-3 py-1.5 rounded font-bold flex items-center gap-1"
                      aria-label={`Eliminar a ${user.name}`}
                    >
                      <i className="fa-solid fa-trash"></i> Eliminar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Borradores propios del administrador */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b pb-3">
          <h3 className="text-lg font-bold text-gray-800">Mis borradores</h3>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <input
              type="search"
              value={draftSearch}
              onChange={(event) => setDraftSearch(event.target.value)}
              placeholder="Buscar borrador..."
              aria-label="Buscar borrador"
              className="px-3 py-1.5 border rounded-lg text-sm w-full sm:w-64"
            />
            <button type="button" onClick={() => navigate('/editor')} className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow flex items-center justify-center gap-1.5 shrink-0">
              <i className="fa-solid fa-plus"></i> Crear nuevo curso
            </button>
          </div>
        </div>

        <div className="h-[24rem] overflow-y-auto pr-2">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 content-start">
            {filteredDrafts.length === 0 && (
              <p className="col-span-full text-center py-8 text-gray-500 text-sm">
                {draftText ? 'No se encontraron borradores que coincidan con tu búsqueda.' : 'No tienes borradores asignados.'}
              </p>
            )}
            {filteredDrafts.map((course) => {
              const [badgeClass, badgeLabel] = DRAFT_BADGE[course.status] ?? DRAFT_BADGE.BORRADOR;
              return (
                <div key={course.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm flex flex-col justify-between">
                  <div>
                    <img src={courseCover(course)} alt={`Portada del curso ${course.title}`} className="w-full h-36 object-cover" />
                    <div className="p-4 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${badgeClass}`}>{badgeLabel}</span>
                        <span className="text-xs text-gray-400 font-medium">{course.modules.length} Módulos</span>
                      </div>
                      <h4 className="font-bold text-md text-gray-800">{course.title}</h4>
                      <p className="text-xs text-gray-500 line-clamp-2">{course.description}</p>
                    </div>
                  </div>
                  <div className="p-4 border-t bg-gray-50 flex gap-2">
                    <button type="button" onClick={() => navigate(`/course/${course.id}`)} className="flex-1 border text-gray-700 py-1.5 rounded text-xs font-bold hover:bg-gray-100">
                      Ver detalles
                    </button>
                    <button type="button" onClick={() => navigate(`/editor/${course.id}`)} className="flex-1 bg-uleam-red text-white py-1.5 rounded text-xs font-bold hover:bg-uleam-redHover shadow">
                      Editar
                    </button>
                    {course.status === 'BORRADOR' && (
                      <button
                        type="button"
                        onClick={() => setDraftToDelete(course)}
                        className="border border-red-600 text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded text-xs font-bold"
                        aria-label={`Eliminar borrador ${course.title}`}
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {profileUserId && <ProfileModal userId={profileUserId} onClose={() => setProfileUserId(null)} />}
      {showCreateUser && <CreateUserModal onClose={() => setShowCreateUser(false)} />}
      {userToDelete && (
        <DeleteUserModal
          user={userToDelete}
          deleting={deletingUser}
          onCancel={() => setUserToDelete(null)}
          onConfirm={handleConfirmDeleteUser}
        />
      )}
      {draftToDelete && (
        <DeleteDraftModal
          course={draftToDelete}
          deleting={deletingDraft}
          onCancel={() => setDraftToDelete(null)}
          onConfirm={handleConfirmDeleteDraft}
        />
      )}
      {courseToDisable && (
        <ConfirmDisableModal
          course={courseToDisable}
          disabling={disablingCourse}
          onCancel={() => setCourseToDisable(null)}
          onConfirm={handleConfirmDisable}
        />
      )}
      {courseToDelete && (
        <ConfirmDeleteModal
          course={courseToDelete}
          deleting={deletingCourse}
          onCancel={() => setCourseToDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </section>
  );
}
