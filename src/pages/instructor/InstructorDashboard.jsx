import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { courseCover } from '../../utils/cover';

const STATUS_BADGE = {
  PUBLICADO: ['bg-green-100 text-green-700', 'Publicado'],
  PENDIENTE: ['bg-yellow-100 text-yellow-800', 'Pendiente Admin'],
  BORRADOR: ['bg-gray-100 text-gray-600', 'Borrador'],
  DESHABILITADO: ['bg-red-100 text-red-700', 'Deshabilitado'],
};

export default function InstructorDashboard() {
  const { currentUser, courses } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState('creados');

  const mine = courses.filter((course) => course.instructorId === currentUser.id);
  const visible = mine.filter((course) =>
    tab === 'creados' ? ['PUBLICADO', 'PENDIENTE', 'DESHABILITADO'].includes(course.status) : course.status === 'BORRADOR',
  );

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b pb-4 gap-4">
        <h2 className="text-2xl font-bold text-gray-800">Panel del Instructor</h2>
        <button type="button" onClick={() => navigate('/editor')} className="bg-uleam-red hover:bg-uleam-redHover text-white px-4 py-2 rounded-lg text-sm font-bold shadow flex items-center gap-2">
          <i className="fa-solid fa-plus"></i> Crear nuevo curso
        </button>
      </div>

      <div className="flex space-x-4 border-b border-gray-200">
        <button type="button" onClick={() => setTab('creados')} className={tab === 'creados' ? 'pb-2 font-bold text-uleam-red border-b-2 border-uleam-red' : 'pb-2 font-bold text-gray-500 hover:text-gray-700'}>
          Cursos Creados / Publicados
        </button>
        <button type="button" onClick={() => setTab('borradores')} className={tab === 'borradores' ? 'pb-2 font-bold text-uleam-red border-b-2 border-uleam-red' : 'pb-2 font-bold text-gray-500 hover:text-gray-700'}>
          Borradores
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visible.length === 0 && <p className="col-span-full text-center py-8 text-gray-500 text-sm">No tienes cursos en esta categoría.</p>}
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
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
