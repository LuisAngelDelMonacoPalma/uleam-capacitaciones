import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Field, { inputClass } from '../../components/Field';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES, DEFAULT_COVER } from '../../data/seed';
import { useForm } from '../../hooks/useForm';
import { courseCover } from '../../utils/cover';
import { uid } from '../../utils/ids';
import { homePathFor } from '../../utils/routes';
import { validateField } from '../../validation/rules';
import { courseSchema, moduleTitleSchema } from '../../validation/schemas';
import AddContentModal from './AddContentModal';

const FIELDS = Object.keys(courseSchema);

const newCourse = (user) => ({
  id: uid('c'),
  title: '',
  category: 'Programación',
  instructorId: user.id,
  instructorName: user.name,
  description: '',
  cover: DEFAULT_COVER,
  status: 'BORRADOR',
  pendingAction: null,
  modules: [],
});

// Cada curso (o curso nuevo) abre con su propio estado de edición
export default function CourseEditorPage() {
  const { courseId } = useParams();
  return <CourseEditor key={courseId ?? 'nuevo'} courseId={courseId} />;
}

function CourseEditor({ courseId }) {
  const { currentUser, users, getCourse, saveCourse, addNotification, requestDisableCourse } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const existing = courseId ? getCourse(courseId) : null;
  const isAdmin = currentUser.role === 'admin';

  // Copia de trabajo: los cambios solo se guardan al pulsar un botón de guardado
  const [draft] = useState(() => (existing ? JSON.parse(JSON.stringify(existing)) : newCourse(currentUser)));
  const form = useForm({ title: draft.title, category: draft.category, description: draft.description }, courseSchema);
  const [instructorId, setInstructorId] = useState(draft.instructorId);
  const [modules, setModules] = useState(draft.modules);
  const [moduleErrors, setModuleErrors] = useState({});
  const [addingToModule, setAddingToModule] = useState(null);

  const home = homePathFor(currentUser.role);
  const notAllowed = existing && !isAdmin && existing.instructorId !== currentUser.id;
  if ((courseId && !existing) || notAllowed) return <Navigate to={home} replace />;

  /* ---------- Módulos y contenido ---------- */
  const addModule = () =>
    setModules((prev) => [...prev, { id: uid('m'), title: `Módulo ${prev.length + 1}: Nuevo Módulo`, items: [] }]);

  const renameModule = (moduleId, title) => {
    setModules((prev) => prev.map((m) => (m.id === moduleId ? { ...m, title } : m)));
    setModuleErrors((prev) => ({ ...prev, [moduleId]: validateField(title, moduleTitleSchema.title) }));
  };

  const removeModule = (moduleId) => setModules((prev) => prev.filter((m) => m.id !== moduleId));

  const addItem = (type, title) => {
    setModules((prev) => prev.map((m) => (m.id === addingToModule ? { ...m, items: [...m.items, { id: uid('i'), type, title }] } : m)));
    setAddingToModule(null);
  };

  const removeItem = (moduleId, itemId) =>
    setModules((prev) => prev.map((m) => (m.id === moduleId ? { ...m, items: m.items.filter((i) => i.id !== itemId) } : m)));

  /* ---------- Validación y guardado ---------- */
  const validateEditor = () => {
    const errors = form.validateAll();
    const moduleProblems = {};
    modules.forEach((m) => {
      const error = validateField(m.title, moduleTitleSchema.title);
      if (error) moduleProblems[m.id] = error;
    });
    setModuleErrors(moduleProblems);

    const firstField = FIELDS.find((name) => errors[name]);
    const firstModule = Object.keys(moduleProblems)[0];
    if (firstField) document.getElementById(`edit-course-${firstField}`)?.focus();
    else if (firstModule) document.getElementById(`module-title-${firstModule}`)?.focus();

    const valid = !firstField && !firstModule;
    if (!valid) showToast('Revise los campos marcados en rojo.', 'error');
    return valid;
  };

  const buildCourse = (changes) => {
    const clean = form.getCleanValues();
    const instructor = isAdmin ? users.find((u) => u.id === instructorId) : null;
    return {
      ...draft,
      title: clean.title,
      category: clean.category,
      description: clean.description,
      instructorId: instructor?.id ?? draft.instructorId,
      instructorName: instructor?.name ?? draft.instructorName,
      modules: modules.map((m) => ({ ...m, title: m.title.trim() })),
      ...changes,
    };
  };

  const saveDraft = () => {
    if (!validateEditor()) return;
    saveCourse(buildCourse({ status: 'BORRADOR', pendingAction: null }));
    showToast('Curso guardado en Borradores.');
    navigate(home);
  };

  const submitForPublish = () => {
    if (!validateEditor()) return;
    if (isAdmin) {
      saveCourse(buildCourse({ status: 'PUBLICADO', pendingAction: null }));
      showToast('Curso publicado en la plataforma.');
    } else {
      const course = buildCourse({ status: 'PENDIENTE', pendingAction: 'PUBLICACION' });
      saveCourse(course);
      addNotification(`Solicitud enviada al Administrador para publicar "${course.title}".`);
      showToast('Solicitud de publicación enviada al administrador.');
    }
    navigate(home);
  };

  const requestDisable = () => {
    requestDisableCourse(existing.id);
    showToast('Solicitud de deshabilitar enviada al administrador.');
    navigate(home);
  };

  const canRequestDisable = existing && !isAdmin && existing.status === 'PUBLICADO' && !existing.pendingAction;
  const fieldProps = (name) => ({
    id: `edit-course-${name}`,
    label: courseSchema[name].label,
    hint: courseSchema[name].hint,
    example: courseSchema[name].example,
    error: form.errors[name],
  });
  const bind = (name) => ({
    value: form.values[name],
    onChange: (event) => form.setValue(name, event.target.value),
    onBlur: () => form.onBlur(name),
  });

  return (
    <section className="space-y-6">
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b pb-4">
          <h2 className="text-xl font-bold text-uleam-red flex items-center gap-2">
            <i className="fa-solid fa-pen-to-square"></i>
            <span>{existing ? 'Editar curso' : 'Crear curso'}</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => navigate(home)} className="border text-gray-600 hover:bg-gray-100 px-3 py-1.5 rounded text-xs font-bold">Cancelar</button>
            <button type="button" onClick={saveDraft} className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1.5 rounded text-xs font-bold">Guardar Borrador</button>
            <button type="button" onClick={submitForPublish} className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded text-xs font-bold shadow">
              {isAdmin ? 'Publicar' : 'Publicar / Solicitar Aprobación'}
            </button>
            {canRequestDisable && (
              <button type="button" onClick={requestDisable} className="bg-red-800 hover:bg-red-900 text-white px-3 py-1.5 rounded text-xs font-bold">Solicitar deshabilitación</button>
            )}
          </div>
        </div>

        {existing?.pendingAction === 'DESHABILITACION' && !isAdmin && (
          <p className="text-xs bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-md px-3 py-2">
            Ya enviaste una solicitud de deshabilitación de este curso; está pendiente de aprobación del administrador.
          </p>
        )}

        <form onSubmit={(event) => event.preventDefault()} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field {...fieldProps('title')} className="md:col-span-2">
              {(a11y) => <input type="text" {...a11y} {...bind('title')} className={inputClass(form.errors.title)} />}
            </Field>
            <Field {...fieldProps('category')}>
              {(a11y) => (
                <select {...a11y} {...bind('category')} className={inputClass(form.errors.category, 'bg-white')}>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              )}
            </Field>
          </div>

          {isAdmin && (
            <Field id="edit-course-instructor" label="Instructor Asignado">
              {(a11y) => (
                <select {...a11y} value={instructorId} onChange={(event) => setInstructorId(event.target.value)} className={inputClass('', 'bg-white')}>
                  {users.filter((u) => u.role === 'instructor' || u.role === 'admin').map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              )}
            </Field>
          )}

          <Field {...fieldProps('description')}>
            {(a11y) => <textarea rows={3} placeholder="Descripción amplia del programa de capacitación..." {...a11y} {...bind('description')} className={inputClass(form.errors.description)} />}
          </Field>

          <div>
            <p className="block text-xs font-bold text-gray-700 mb-1">Portada del curso (Imagen)</p>
            <div className="flex items-center gap-4">
              <img src={courseCover(draft)} alt="Portada por defecto" className="w-40 h-24 object-cover rounded-md border" />
              <p className="text-xs text-gray-500">Se usa la portada por defecto. La carga de portadas personalizadas se habilitará cuando exista una base de datos.</p>
            </div>
          </div>
        </form>

        {/* Módulos */}
        <div className="border-t pt-4 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-md font-bold text-gray-800">Módulos del Curso</h3>
            <button type="button" onClick={addModule} className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1">
              <i className="fa-solid fa-plus"></i> Agregar módulo
            </button>
          </div>

          <div className="space-y-4">
            {modules.length === 0 && <p className="text-xs text-gray-400 italic">Este curso aún no tiene módulos.</p>}
            {modules.map((module) => (
              <div key={module.id} className="bg-gray-50 border rounded-lg p-4 space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <Field id={`module-title-${module.id}`} error={moduleErrors[module.id]} className="w-full">
                    {(a11y) => (
                      <input type="text" aria-label="Nombre del módulo" {...a11y} value={module.title} onChange={(event) => renameModule(module.id, event.target.value)} className={inputClass(moduleErrors[module.id], 'font-bold bg-white py-1 px-2')} />
                    )}
                  </Field>
                  <button type="button" onClick={() => removeModule(module.id)} className="text-red-600 hover:text-red-800 text-sm mt-1" aria-label={`Eliminar ${module.title}`}>
                    <i className="fa-solid fa-trash"></i>
                  </button>
                </div>
                <div className="space-y-1 pl-2">
                  {module.items.length === 0 && <p className="text-[11px] text-gray-400 italic">Sin elementos en este módulo.</p>}
                  {module.items.map((item) => (
                    <div key={item.id} className="bg-white p-2 border rounded flex justify-between items-center text-xs">
                      <span><strong>{item.type.toUpperCase()}:</strong> {item.title}</span>
                      <button type="button" onClick={() => removeItem(module.id, item.id)} className="text-red-600 hover:text-red-800" aria-label={`Eliminar ${item.title}`}>
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => setAddingToModule(module.id)} className="text-xs bg-gray-200 hover:bg-gray-300 px-3 py-1 rounded font-bold text-gray-700">
                  + Agregar lección / recurso / evaluación
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {addingToModule && <AddContentModal onAdd={addItem} onClose={() => setAddingToModule(null)} />}
    </section>
  );
}
