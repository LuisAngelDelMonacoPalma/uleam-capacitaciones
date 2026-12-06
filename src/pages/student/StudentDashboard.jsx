import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES } from '../../data/seed';
import { courseCover } from '../../utils/cover';
import { calcProgress, isCourseCompleted } from '../../utils/progress';
import EnrollModal from './EnrollModal';
import WithdrawModal from './WithdrawModal';

const TAB_ACTIVE = 'font-bold text-lg text-uleam-red border-b-2 border-uleam-red pb-1';
const TAB_INACTIVE = 'font-bold text-lg text-gray-500 hover:text-gray-800 pb-1';

function MyCourses() {
  const { currentUser, courses, enrollments, setEnrollments } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [subtab, setSubtab] = useState('en-curso');
  const [search, setSearch] = useState('');
  const showCompleted = subtab === 'completados';
  const [withdrawCourse, setWithdrawCourse] = useState(null);

  if (!currentUser) {
    return null;
  }

  const tabItems = enrollments
    .filter((enrollment) => enrollment.userId === currentUser.id)
    .map((enrollment) => ({
      enrollment,
      course: courses.find((c) => c.id === enrollment.courseId),
    }))
    .filter(({ course }) => Boolean(course))
    .filter(({ course, enrollment }) => isCourseCompleted(course, enrollment) === showCompleted);

  const query = search.trim().toLowerCase();
  const items = tabItems.filter(
    ({ course }) =>
      course.title.toLowerCase().includes(query) ||
      (course.description ?? '').toLowerCase().includes(query) ||
      (course.category ?? '').toLowerCase().includes(query),
  );

  const handleWithdraw = (courseId, courseTitle) => {
    setWithdrawCourse({ courseId, courseTitle });
  };

  const closeWithdrawModal = () => {
    setWithdrawCourse(null);
  };

  const handleWithdrawSuccess = (courseId, courseTitle) => {
    setEnrollments((prev) =>
      prev.filter((e) => !(e.userId === currentUser.id && e.courseId === courseId))
    );
    showToast?.(`Te has retirado de "${courseTitle}".`, 'info');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 justify-between sm:items-center">
        <div className="flex space-x-3 bg-gray-200 p-1 rounded-lg w-fit text-sm">
          <button
            type="button"
            onClick={() => setSubtab('en-curso')}
            className={
              !showCompleted
                ? 'px-4 py-1.5 rounded-md font-semibold bg-white text-gray-800 shadow-sm'
                : 'px-4 py-1.5 rounded-md font-semibold text-gray-600 hover:text-gray-900'
            }
          >
            En curso
          </button>
          <button
            type="button"
            onClick={() => setSubtab('completados')}
            className={
              showCompleted
                ? 'px-4 py-1.5 rounded-md font-semibold bg-white text-gray-800 shadow-sm'
                : 'px-4 py-1.5 rounded-md font-semibold text-gray-600 hover:text-gray-900'
            }
          >
            Completados
          </button>
        </div>

        <div className="relative w-full sm:w-80">
          <i className="fa-solid fa-magnifying-glass absolute left-3 top-3 text-gray-400"></i>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={showCompleted ? 'Buscar en cursos completados...' : 'Buscar en cursos en curso...'}
            aria-label={showCompleted ? 'Buscar en cursos completados' : 'Buscar en cursos en curso'}
            className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-uleam-red"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.length === 0 && (
          <div className="col-span-full text-center py-12 bg-white rounded-xl border border-dashed border-gray-300">
            <i className="fa-solid fa-graduation-cap text-4xl text-gray-300 mb-2"></i>
            <p className="text-gray-500 text-sm font-medium">
              {query ? 'No se encontraron cursos que coincidan con tu búsqueda.' : 'No tienes cursos en esta sección.'}
            </p>
            {!showCompleted && !query && (
              <Link
                to="/student/catalogo"
                className="mt-3 inline-block text-xs bg-uleam-red text-white font-bold px-3 py-1.5 rounded"
              >
                Explorar catálogo
              </Link>
            )}
          </div>
        )}

        {items.map(({ course, enrollment }) => {
          const progress = calcProgress(course, enrollment);
          return (
            <div
              key={course.id}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <img
                  src={courseCover(course)}
                  alt={`Portada del curso ${course.title}`}
                  className="w-full h-36 object-cover"
                />
                <div className="p-4 space-y-2">
                  {course.status === 'EN_EDICION' && (
                    <span className="inline-block text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      En Edición
                    </span>
                  )}
                  <h3 className="font-bold text-md text-gray-800">{course.title}</h3>
                  <p className="text-xs text-gray-500 line-clamp-2">{course.description}</p>
                  <div className="pt-2">
                    <div className="flex justify-between text-xs font-semibold text-gray-600 mb-1">
                      <span>Progreso</span>
                      <span>{progress}%</span>
                    </div>
                    <div
                      className="w-full bg-gray-200 rounded-full h-2"
                      role="progressbar"
                      aria-valuenow={progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="bg-uleam-red h-2 rounded-full"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-4 border-t bg-gray-50 flex gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/course/${course.id}`)}
                  className="flex-1 bg-uleam-red hover:bg-uleam-redHover text-white py-2 rounded-lg text-xs font-bold shadow transition"
                >
                  {showCompleted ? 'Ver detalles / Certificado' : 'Continuar'}
                </button>
                {!showCompleted && !enrollment.completed && (
                  <button
                    type="button"
                    onClick={() => handleWithdraw(course.id, course.title)}
                    className="flex-1 border border-red-600 text-red-600 hover:bg-red-50 py-2 rounded-lg text-xs font-bold transition"
                    title="Retirarse del curso (perderás tu progreso)"
                  >
                    <i className="fa-solid fa-door-open mr-1"></i> Retirarse
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {withdrawCourse && (
        <WithdrawModal
          courseId={withdrawCourse.courseId}
          courseTitle={withdrawCourse.courseTitle}
          onClose={closeWithdrawModal}
          onSuccess={() =>
            handleWithdrawSuccess(withdrawCourse.courseId, withdrawCourse.courseTitle)
          }
        />
      )}
    </div>
  );
}

function Catalog() {
  const { currentUser, courses, getEnrollment } = useApp();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [selected, setSelected] = useState(null);

  if (!currentUser) {
    return null;
  }

  const isStaff = currentUser.role === 'instructor' || currentUser.role === 'admin';
  const text = search.trim().toLowerCase();
  const filtered = courses
    .filter((course) => course.status === 'PUBLICADO' || course.status === 'EN_EDICION')
    .filter(
      (course) =>
        (course.title.toLowerCase().includes(text) ||
          course.description.toLowerCase().includes(text)) &&
        (category === 'ALL' || course.category === category)
    );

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
          <label htmlFor="catalog-category" className="text-xs font-bold text-gray-600 uppercase">
            Categoría:
          </label>
          <select
            id="catalog-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="border rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-uleam-red"
          >
            <option value="ALL">Todas las categorías</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.length === 0 && (
          <p className="col-span-full text-center py-8 text-gray-500 text-sm">
            No se encontraron cursos disponibles.
          </p>
        )}
        {filtered.map((course) => {
          const isEnrolled = Boolean(getEnrollment(currentUser.id, course.id));
          const statusBadge =
            course.status === 'EN_EDICION' ? (
              <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                En Edición
              </span>
            ) : null;
          return (
            <div
              key={course.id}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm hover:shadow transition flex flex-col justify-between"
            >
              <div>
                <img
                  src={courseCover(course)}
                  alt={`Portada del curso ${course.title}`}
                  className="w-full h-36 object-cover"
                />
                <div className="p-4 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <span className="text-[10px] font-bold text-uleam-red bg-red-50 px-2 py-0.5 rounded border border-red-100">
                      {course.category}
                    </span>
                    {statusBadge}
                  </div>
                  <h3 className="font-bold text-md text-gray-800">{course.title}</h3>
                  <p className="text-xs text-gray-500 line-clamp-2">{course.description}</p>
                </div>
              </div>
              <div className="p-4 border-t bg-gray-50">
                <button
                  type="button"
                  onClick={() => setSelected(course)}
                  className="w-full border border-uleam-red text-uleam-red hover:bg-uleam-red hover:text-white py-2 rounded-lg text-xs font-bold transition"
                >
                  {isStaff
                    ? 'Ver detalles'
                    : isEnrolled
                      ? 'Ver detalles'
                      : 'Ver detalles e Inscribirme'}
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
  const { currentUser } = useApp();
  const isStudent = currentUser?.role === 'estudiante';

  return (
    <section className="space-y-6">
      {isStudent ? (
        <div className="border-b border-gray-300 flex space-x-6 pb-2">
          <Link to="/student/mis-cursos" className={tab === 'mis-cursos' ? TAB_ACTIVE : TAB_INACTIVE}>
            Mis cursos
          </Link>
          <Link to="/student/catalogo" className={tab === 'catalogo' ? TAB_ACTIVE : TAB_INACTIVE}>
            Catálogo de Cursos
          </Link>
        </div>
      ) : (
        <div className="border-b border-gray-300 pb-2">
          <h2 className="text-xl font-bold text-uleam-red">Catálogo de Cursos</h2>
        </div>
      )}
      {isStudent && tab === 'mis-cursos' ? <MyCourses /> : <Catalog />}
    </section>
  );
}