import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { CATEGORIES } from '../../data/seed';
import { courseCover } from '../../utils/cover';
import { calcProgress, isCourseCompleted } from '../../utils/progress';
import EnrollModal from './EnrollModal';

const TAB_ACTIVE = 'font-bold text-lg text-uleam-red border-b-2 border-uleam-red pb-1';
const TAB_INACTIVE = 'font-bold text-lg text-gray-500 hover:text-gray-800 pb-1';

function MyCourses() {
  const { currentUser, courses, enrollments } = useApp();
  const navigate = useNavigate();
  const [subtab, setSubtab] = useState('en-curso');
  const showCompleted = subtab === 'completados';

  const items = enrollments
    .filter((enrollment) => enrollment.userId === currentUser.id)
    .map((enrollment) => ({ enrollment, course: courses.find((c) => c.id === enrollment.courseId) }))
    .filter(({ course }) => Boolean(course))
    .filter(({ course, enrollment }) => isCourseCompleted(course, enrollment) === showCompleted);

  return (
    <div className="space-y-4">
      <div className="flex space-x-3 bg-gray-200 p-1 rounded-lg w-fit text-sm">
        <button type="button" onClick={() => setSubtab('en-curso')} className={!showCompleted ? 'px-4 py-1.5 rounded-md font-semibold bg-white text-gray-800 shadow-sm' : 'px-4 py-1.5 rounded-md font-semibold text-gray-600 hover:text-gray-900'}>
          En curso
        </button>
        <button type="button" onClick={() => setSubtab('completados')} className={showCompleted ? 'px-4 py-1.5 rounded-md font-semibold bg-white text-gray-800 shadow-sm' : 'px-4 py-1.5 rounded-md font-semibold text-gray-600 hover:text-gray-900'}>
          Completados
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.length === 0 && (
          <div className="col-span-full text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
            <i className="fa-solid fa-graduation-cap text-4xl text-gray-300 mb-2"></i>
            <p className="text-gray-500 text-sm font-medium">No tienes cursos en esta sección.</p>
            {!showCompleted && (
              <Link to="/student/catalogo" className="mt-3 inline-block text-xs bg-uleam-red text-white font-bold px-3 py-1.5 rounded">
                Explorar catálogo
              </Link>
            )}
          </div>
        )}
        {items.map(({ course, enrollment }) => {
          const progress = calcProgress(course, enrollment);
          return (
            <div key={course.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between">
              <div>
                <img src={courseCover(course)} alt={`Portada del curso ${course.title}`} className="w-full h-36 object-cover" />
                <div className="p-4 space-y-2">
                  <h3 className="font-bold text-md text-gray-800">{course.title}</h3>
                  <p className="text-xs text-gray-500 line-clamp-2">{course.description}</p>
                  <div className="pt-2">
                    <div className="flex justify-between text-xs font-semibold text-gray-600 mb-1">
                      <span>Progreso</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                      <div className="bg-uleam-red h-2 rounded-full" style={{ width: `${progress}%` }}></div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 border-t bg-gray-50">
                <button type="button" onClick={() => navigate(`/course/${course.id}`)} className="w-full bg-uleam-red hover:bg-uleam-redHover text-white py-2 rounded-lg text-xs font-bold shadow transition">
                  {showCompleted ? 'Ver detalles / Certificado' : 'Continuar'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Catalog() {
  const { currentUser, courses, getEnrollment } = useApp();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [selected, setSelected] = useState(null);

  const text = search.trim().toLowerCase();
  const filtered = courses
    .filter((course) => course.status === 'PUBLICADO')
    .filter((course) => (course.title.toLowerCase().includes(text) || course.description.toLowerCase().includes(text)) && (category === 'ALL' || course.category === category));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white p-4 rounded-xl border shadow-sm">
        <div className="relative w-full sm:w-80">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-3 text-gray-400"></i>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar curso..."
            aria-label="Buscar curso"
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-uleam-red"
          />
        </div>
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <label htmlFor="catalog-category" className="text-xs font-bold text-gray-600 uppercase">Categoría:</label>
          <select id="catalog-category" value={category} onChange={(event) => setCategory(event.target.value)} className="border rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-uleam-red">
            <option value="ALL">Todas las categorías</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.length === 0 && <p className="col-span-full text-center py-8 text-gray-500 text-sm">No se encontraron cursos disponibles.</p>}
        {filtered.map((course) => {
          const isEnrolled = Boolean(getEnrollment(currentUser.id, course.id));
          return (
            <div key={course.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow transition flex flex-col justify-between">
              <div>
                <img src={courseCover(course)} alt={`Portada del curso ${course.title}`} className="w-full h-36 object-cover" />
                <div className="p-4 space-y-2">
                  <span className="text-[10px] font-bold text-uleam-red bg-red-50 px-2 py-0.5 rounded border border-red-100">{course.category}</span>
                  <h3 className="font-bold text-md text-gray-800">{course.title}</h3>
                  <p className="text-xs text-gray-500 line-clamp-2">{course.description}</p>
                </div>
              </div>
              <div className="p-4 border-t bg-gray-50">
                <button type="button" onClick={() => setSelected(course)} className="w-full border border-uleam-red text-uleam-red hover:bg-uleam-red hover:text-white py-2 rounded-lg text-xs font-bold transition">
                  {isEnrolled ? 'Ver detalles' : 'Ver detalles e Inscribirme'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {selected && <EnrollModal course={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

export default function StudentDashboard({ tab }) {
  return (
    <section className="space-y-6">
      <div className="border-b border-gray-300 flex space-x-6 pb-2">
        <Link to="/student/mis-cursos" className={tab === 'mis-cursos' ? TAB_ACTIVE : TAB_INACTIVE}>Mis cursos</Link>
        <Link to="/student/catalogo" className={tab === 'catalogo' ? TAB_ACTIVE : TAB_INACTIVE}>Catálogo de Cursos</Link>
      </div>
      {tab === 'mis-cursos' ? <MyCourses /> : <Catalog />}
    </section>
  );
}
