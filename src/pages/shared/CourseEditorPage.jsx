import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Field, { inputClass } from '../../components/Field';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES, DEFAULT_COVER } from '../../data/seed';
import { useForm } from '../../hooks/useForm';
import { removeCourseFile, RESOURCES_BUCKET, VIDEOS_BUCKET } from '../../services/supabaseStorage';
import { courseCover } from '../../utils/cover';
import { uid } from '../../utils/ids';
import { homePathFor } from '../../utils/routes';
import { formatFileSize, getResourceMeta } from '../../validation/files';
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

function cleanupItemFile(item) {
  if (!item?.filePath) return;
  const bucket = item.type === 'leccion' ? VIDEOS_BUCKET : RESOURCES_BUCKET;
  removeCourseFile(bucket, item.filePath);
}

function ItemBadge({ item }) {
  if (item.type === 'leccion') {
    if (!item.videoUrl) return <span className="text-[11px] text-gray-400">Sin video</span>;
    return (
      <span className="text-[11px] text-gray-500 flex items-center gap-1">
        <i className="fa-solid fa-film text-uleam-red"></i>
        {item.fileName || 'Video'} {item.fileSize ? `(${formatFileSize(item.fileSize)})` : ''}
      </span>
    );
  }
  if (item.type === 'recurso') {
    const meta = getResourceMeta(item);
    if (meta.isLink) {
      return (
        <span className="text-[11px] text-blue-600 flex items-center gap-1 truncate max-w-xs">
          <i className={`fa-solid ${meta.icon}`}></i> Enlace: {item.externalUrl}
        </span>
      );
    }
    if (item.fileUrl) {
      return (
        <span className="text-[11px] text-gray-500 flex items-center gap-1">
          <i className={`fa-solid ${meta.icon} text-blue-600`}></i>
          {meta.label}: {item.fileName || 'Archivo'} {item.fileSize ? `(${formatFileSize(item.fileSize)})` : ''}
        </span>
      );
    }
    return <span className="text-[11px] text-gray-400">Sin adjunto</span>;
  }
  return <span className="text-[11px] text-uleam-green">Cuestionario</span>;
}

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
  const [modalState, setModalState] = useState(null); // { moduleId, item: object | null }
  const [saving, setSaving] = useState(false);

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

  const removeModule = (moduleId) => {
    const target = modules.find((m) => m.id === moduleId);
    target?.items.forEach(cleanupItemFile);
    setModules((prev) => prev.filter((m) => m.id !== moduleId));
  };

  const saveContentItem = (savedItem) => {
    if (!modalState) return;
    const { moduleId, item: editingItem } = modalState;
    setModules((prev) =>
      prev.map((m) => {
        if (m.id !== moduleId) return m;
        const nextItems = editingItem
          ? m.items.map((i) => (i.id === editingItem.id ? savedItem : i))
          : [...m.items, savedItem];
        return { ...m, items: nextItems };
      }),
    );
    setModalState(null);
  };

  const removeItem = (moduleId, itemId) => {
    const targetModule = modules.find((m) => m.id === moduleId);
    const targetItem = targetModule?.items.find((i) => i.id === itemId);
    cleanupItemFile(targetItem);
    setModules((prev) => prev.map((m) => (m.id === moduleId ? { ...m, items: m.items.filter((i) => i.id !== itemId) } : m)));
  };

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

  const saveDraft = async () => {
    if (!validateEditor()) return;
    setSaving(true);
    try {
      await saveCourse(buildCourse({ status: 'BORRADOR', pendingAction: null }));
      showToast('Curso guardado en Borradores.');
      navigate(home);
    } catch (error) {
      showToast(error?.message || 'No se pudo guardar el borrador.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitForPublish = async () => {
    if (!validateEditor()) return;
    setSaving(true);
    try {
      if (isAdmin) {
        await saveCourse(buildCourse({ status: 'PUBLICADO', pendingAction: null }));
        showToast('Curso publicado en la plataforma.');
      } else {
        const course = buildCourse({ status: 'PENDIENTE', pendingAction: 'PUBLICACION' });
        await saveCourse(course);
        await addNotification(`Solicitud enviada al Administrador para publicar "${course.title}".`, currentUser.id);
        showToast('Solicitud de publicación enviada al administrador.');
      }
      navigate(home);
    } catch (error) {
      showToast(error?.message || 'No se pudo guardar el curso.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const requestDisable = async () => {
    setSaving(true);
    try {
      await requestDisableCourse(existing.id);
      showToast('Solicitud de deshabilitar enviada al administrador.');
      navigate(home);
    } catch (error) {
      showToast(error?.message || 'No se pudo enviar la solicitud.', 'error');
    } finally {
      setSaving(false);
    }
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
            <button type="button" disabled={saving} onClick={() => navigate(home)} className="border text-gray-600 hover:bg-gray-100 px-3 py-1.5 rounded text-xs font-bold disabled:opacity-50">Cancelar</button>
            <button type="button" disabled={saving} onClick={saveDraft} className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1.5 rounded text-xs font-bold disabled:opacity-50">Guardar Borrador</button>
            <button type="button" disabled={saving} onClick={submitForPublish} className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded text-xs font-bold shadow disabled:opacity-60">
              {saving ? 'Guardando...' : isAdmin ? 'Publicar' : 'Publicar / Solicitar Aprobación'}
            </button>
            {canRequestDisable && (
              <button type="button" disabled={saving} onClick={requestDisable} className="bg-red-800 hover:bg-red-900 text-white px-3 py-1.5 rounded text-xs font-bold disabled:opacity-50">Solicitar deshabilitación</button>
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
              <p className="text-xs text-gray-500">Se usa la portada institucional por defecto.</p>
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
                <div className="space-y-1.5 pl-2">
                  {module.items.length === 0 && <p className="text-[11px] text-gray-400 italic">Sin elementos en este módulo.</p>}
                  {module.items.map((item) => (
                    <div key={item.id} className="bg-white p-2.5 border rounded flex justify-between items-center gap-3 text-xs">
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate"><strong>{item.type.toUpperCase()}:</strong> {item.title}</p>
                        <ItemBadge item={item} />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setModalState({ moduleId: module.id, item })}
                          className="text-gray-500 hover:text-uleam-red"
                          aria-label={`Editar ${item.title}`}
                        >
                          <i className="fa-solid fa-pen"></i>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(module.id, item.id)}
                          className="text-red-600 hover:text-red-800"
                          aria-label={`Eliminar ${item.title}`}
                        >
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={() => setModalState({ moduleId: module.id, item: null })} className="text-xs bg-gray-200 hover:bg-gray-300 px-3 py-1 rounded font-bold text-gray-700">
                  + Agregar lección / recurso / evaluación
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {modalState && (
        <AddContentModal
          courseId={draft.id}
          initialItem={modalState.item}
          onSave={saveContentItem}
          onClose={() => setModalState(null)}
        />
      )}
    </section>
  );
}
