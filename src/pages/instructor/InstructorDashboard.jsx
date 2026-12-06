import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../../components/Modal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { courseCover } from '../../utils/cover';

const STATUS_BADGE = {
  PUBLICADO: ['bg-green-100 text-green-700', 'Publicado'],
  EN_EDICION: ['bg-blue-100 text-blue-700', 'En Edición'],
  PENDIENTE: ['bg-yellow-100 text-yellow-800', 'Pendiente Admin'],
  BORRADOR: ['bg-gray-100 text-gray-600', 'Borrador'],
  DESHABILITADO: ['bg-red-100 text-red-700', 'Deshabilitado'],
};

function DeleteDraftModal({ course, deleting, onCancel, onConfirm }) {
  return (
    <Modal onClose={deleting ? undefined : onCancel} labelledBy="inst-delete-draft-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-gray-200">
        <div className="w-12 h-12 rounded-full bg-red-100 text-uleam-red flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-trash-can"></i>
        </div>
        <h3 id="inst-delete-draft-title" className="text-lg font-bold text-gray-800">¿Eliminar borrador?</h3>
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

export default function InstructorDashboard() {
  const { currentUser, courses, deleteCourse } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState('creados');
  const [search, setSearch] = useState('');
  const [draftToDelete, setDraftToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const mine = courses.filter((course) => course.instructorId === currentUser.id);
  const tabCourses = mine.filter((course) =>
    tab === 'creados' ? ['PUBLICADO', 'EN_EDICION', 'PENDIENTE', 'DESHABILITADO'].includes(course.status) : course.status === 'BORRADOR',
  );
  const query = search.trim().toLowerCase();
  const visible = tabCourses.filter(
    (course) =>
      course.title.toLowerCase().includes(query) ||
      (course.description ?? '').toLowerCase().includes(query) ||
      (course.category ?? '').toLowerCase().includes(query),
  );

  const handleConfirmDelete = async () => {
    if (!draftToDelete) return;
    setDeleting(true);
    try {
      await deleteCourse(draftToDelete.id);
      showToast(`Borrador "${draftToDelete.title}" eliminado.`);
      setDraftToDelete(null);
    } catch (error) {
      showToast(error?.message || 'No se pudo eliminar el borrador.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between border-b border-gray-200 gap-3">
        <div className="flex space-x-4">
          <button type="button" onClick={() => setTab('creados')} className={tab === 'creados' ? 'pb-3 font-bold text-uleam-red border-b-2 border-uleam-red' : 'pb-3 font-bold text-gray-500 hover:text-gray-700'}>
            Cursos Creados / Publicados
          </button>
          <button type="button" onClick={() => setTab('borradores')} className={tab === 'borradores' ? 'pb-3 font-bold text-uleam-red border-b-2 border-uleam-red' : 'pb-3 font-bold text-gray-500 hover:text-gray-700'}>
            Borradores
          </button>
        </div>
        <div className="pb-2">
          <button type="button" onClick={() => navigate('/editor')} className="bg-uleam-red hover:bg-uleam-redHover text-white px-4 py-2 rounded-lg text-sm font-bold shadow flex items-center gap-2">
            <i className="fa-solid fa-plus"></i> Crear nuevo curso
          </button>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-3 text-gray-400"></i>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={tab === 'creados' ? 'Buscar en cursos creados...' : 'Buscar en borradores...'}
            aria-label={tab === 'creados' ? 'Buscar en cursos creados' : 'Buscar en borradores'}
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-uleam-red"
          />
        </div>
        <span className="text-xs text-gray-500 font-medium">
          {visible.length} {visible.length === 1 ? 'curso' : 'cursos'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visible.length === 0 && (
          <p className="col-span-full text-center py-8 text-gray-500 text-sm">
            {query ? 'No se encontraron cursos que coincidan con tu búsqueda.' : 'No tienes cursos en esta categoría.'}
          </p>
        )}
        {visible.map((course) => {
          const [badgeClass, badgeLabel] = STATUS_BADGE[course.status] ?? STATUS_BADGE.BORRADOR;
          return (
            <div key={course.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm flex flex-col justify-between">
              <div>
                <img src={courseCover(course)} alt={`Portada del curso ${course.title}`} className="w-full h-36 object-cover" />
                <div className="p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${badgeClass}`}>{badgeLabel}</span>
                    <span className="text-xs text-gray-400 font-medium">{course.modules.length} Módulos</span>
                  </div>
                  <h3 className="font-bold text-md text-gray-800">{course.title}</h3>
                  <p className="text-xs text-gray-500 line-clamp-2">{course.description}</p>
                </div>
              </div>
              <div className="p-4 border-t bg-gray-50 flex gap-2">
                <button type="button" onClick={() => navigate(`/course/${course.id}`)} className="flex-1 border text-gray-700 py-1.5 rounded text-xs font-bold hover:bg-gray-100">Ver detalles</button>
                <button type="button" onClick={() => navigate(`/editor/${course.id}`)} className="flex-1 bg-uleam-red text-white py-1.5 rounded text-xs font-bold hover:bg-uleam-redHover shadow">Editar</button>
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

      {draftToDelete && (
        <DeleteDraftModal
          course={draftToDelete}
          deleting={deleting}
          onCancel={() => setDraftToDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </section>
  );
}
