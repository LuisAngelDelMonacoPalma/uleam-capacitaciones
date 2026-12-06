import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import Field, { inputClass } from '../../components/Field';
import Modal from '../../components/Modal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { CATEGORIES, DEFAULT_COVER } from '../../data/seed';
import { useForm } from '../../hooks/useForm';
import {
  COVERS_BUCKET,
  extractStoragePath,
  removeCourseFile,
  RESOURCES_BUCKET,
  uploadCourseFile,
  VIDEOS_BUCKET,
} from '../../services/supabaseStorage';
import { courseCover } from '../../utils/cover';
import { uid } from '../../utils/ids';
import {
  DEFAULT_QUIZ_DURATION_MINUTES,
  formatQuizDuration,
  normalizeName,
  validateQuizDuration,
  validateQuizQuestions,
} from '../../utils/quiz';
import { homePathFor } from '../../utils/routes';
import { COVER_ACCEPT, formatFileSize, getResourceMeta, validateCoverFile } from '../../validation/files';
import { validateField } from '../../validation/rules';
import { courseSchema, moduleTitleSchema } from '../../validation/schemas';
import AddContentModal from './AddContentModal';

const FIELDS = Object.keys(courseSchema);
const MAX_MODULE_ITEMS = 20;

const EDITOR_STATUS_BADGE = {
  PUBLICADO: ['bg-green-100 text-green-700', 'Publicado'],
  EN_EDICION: ['bg-blue-100 text-blue-700', 'En Edición'],
  PENDIENTE: ['bg-yellow-100 text-yellow-800', 'Pendiente Admin'],
  BORRADOR: ['bg-gray-100 text-gray-600', 'Borrador'],
  DESHABILITADO: ['bg-red-100 text-red-700', 'Deshabilitado'],
};

function buildCourseSnapshot({ title, category, description, instructorId, cover, modules }) {
  return JSON.stringify({
    title: String(title ?? '').trim(),
    category: category || 'Programación',
    description: String(description ?? '').trim(),
    instructorId: instructorId ?? '',
    cover: cover || DEFAULT_COVER,
    modules: (modules ?? []).map((m) => ({
      id: m.id,
      title: String(m.title ?? '').trim(),
      items: (m.items ?? []).map((item) => ({ ...item })),
    })),
  });
}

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

function reorderList(list, fromId, toId) {
  const fromIndex = list.findIndex((item) => item.id === fromId);
  const toIndex = list.findIndex((item) => item.id === toId);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return list;
  const copy = [...list];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

function nextModuleTitle(existingModules) {
  const used = new Set(existingModules.map((m) => normalizeName(m.title)));
  let n = existingModules.length + 1;
  while (used.has(normalizeName(`Módulo ${n}`))) n += 1;
  return `Módulo ${n}`;
}

function ItemTypeIcon({ item }) {
  if (item.type === 'leccion') {
    return (
      <div className="w-9 h-9 rounded-full bg-red-100 text-uleam-red flex items-center justify-center shrink-0">
        <i className="fa-solid fa-video text-sm"></i>
      </div>
    );
  }
  if (item.type === 'recurso') {
    const meta = getResourceMeta(item);
    return (
      <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
        <i className={`fa-solid ${meta.icon} text-sm`}></i>
      </div>
    );
  }
  return (
    <div className="w-9 h-9 rounded-full bg-green-100 text-uleam-green flex items-center justify-center shrink-0">
      <i className="fa-solid fa-list-check text-sm"></i>
    </div>
  );
}

function ItemBadge({ item }) {
  if (item.type === 'leccion') {
    if (!item.videoUrl) return <span className="text-[11px] text-gray-400">Lección · Sin video</span>;
    return (
      <span className="text-[11px] text-gray-500 flex items-center gap-1 truncate">
        <span className="font-semibold text-gray-600">Lección</span>
        <span>·</span>
        <span className="truncate">
          {item.fileName || 'Video'} {item.fileSize ? `(${formatFileSize(item.fileSize)})` : ''}
        </span>
      </span>
    );
  }
  if (item.type === 'recurso') {
    const meta = getResourceMeta(item);
    if (meta.isLink) {
      return (
        <span className="text-[11px] text-blue-600 flex items-center gap-1 truncate max-w-md">
          <span className="font-semibold">Enlace</span>
          <span>·</span>
          <span className="truncate">{item.externalUrl}</span>
        </span>
      );
    }
    if (item.fileUrl) {
      return (
        <span className="text-[11px] text-gray-500 flex items-center gap-1 truncate">
          <span className="font-semibold text-gray-600">{meta.label}</span>
          <span>·</span>
          <span className="truncate">
            {item.fileName || 'Archivo'} {item.fileSize ? `(${formatFileSize(item.fileSize)})` : ''}
          </span>
        </span>
      );
    }
    return <span className="text-[11px] text-gray-400">Recurso · Sin adjunto</span>;
  }
  const qCount = item.questions?.length ?? 0;
  const durationLabel = formatQuizDuration(item.durationMinutes ?? DEFAULT_QUIZ_DURATION_MINUTES);
  return (
    <span className={`text-[11px] flex items-center gap-1.5 ${item.isDraft ? 'text-amber-700 font-semibold' : 'text-uleam-green font-medium'}`}>
      <span>
        Cuestionario ({qCount} {qCount === 1 ? 'pregunta' : 'preguntas'} · {durationLabel})
      </span>
      {item.isDraft && (
        <span className="bg-amber-100 text-amber-800 border border-amber-200 text-[10px] px-1.5 py-0.5 rounded font-bold">
          BORRADOR
        </span>
      )}
    </span>
  );
}

function DeleteDraftModal({ title, deleting, onCancel, onConfirm }) {
  return (
    <Modal onClose={deleting ? undefined : onCancel} labelledBy="delete-draft-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-gray-200">
        <div className="w-12 h-12 rounded-full bg-red-100 text-uleam-red flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-trash-can"></i>
        </div>
        <h3 id="delete-draft-title" className="text-lg font-bold text-gray-800">¿Eliminar borrador?</h3>
        <p className="text-xs text-gray-600">
          Se eliminará permanentemente el borrador <strong>{title}</strong> y sus archivos adjuntos.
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

function DeleteModuleModal({ module, onCancel, onConfirm }) {
  const count = module.items.length;
  return (
    <Modal onClose={onCancel} labelledBy="delete-module-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border border-gray-200">
        <div className="w-12 h-12 rounded-full bg-red-100 text-uleam-red flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-trash-can"></i>
        </div>
        <h3 id="delete-module-title" className="text-lg font-bold text-gray-800">¿Eliminar módulo?</h3>
        <p className="text-xs text-gray-600">
          Se eliminará el módulo <strong>{module.title.trim() || 'sin nombre'}</strong>
          {count > 0 ? ` junto con sus ${count} ${count === 1 ? 'elemento' : 'elementos'}` : ''}.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50">
            Cancelar
          </button>
          <button type="button" onClick={onConfirm} className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white rounded-lg text-xs font-bold shadow">
            Sí, eliminar
          </button>
        </div>
      </div>
    </Modal>
  );
}

// Cada curso (o curso nuevo) abre con su propio estado de edición
export default function CourseEditorPage() {
  const { courseId } = useParams();
  return <CourseEditor key={courseId ?? 'nuevo'} courseId={courseId} />;
}

function CourseEditor({ courseId }) {
  const {
    currentUser,
    users,
    courses,
    getCourse,
    saveCourse,
    deleteCourse,
    addNotification,
    notifyAdmins,
    requestDisableCourse,
    requestDeleteCourse,
  } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const existing = courseId ? getCourse(courseId) : null;
  const isAdmin = currentUser.role === 'admin';
  const activeInstructors = users.filter((u) => u.role === 'instructor' && u.status === 'ACTIVO');
  const assignableUsers = users.filter(
    (u) =>
      u.id === currentUser.id
      || (u.role === 'instructor' && u.status === 'ACTIVO')
      || u.id === existing?.instructorId,
  );

  const [draft, setDraft] = useState(() => (existing ? JSON.parse(JSON.stringify(existing)) : newCourse(currentUser)));
  const form = useForm({ title: draft.title, category: draft.category, description: draft.description }, courseSchema);
  const [titleDupError, setTitleDupError] = useState('');
  const initialInstructorId = !isAdmin
    ? draft.instructorId
    : assignableUsers.some((u) => u.id === draft.instructorId)
      ? draft.instructorId
      : currentUser.id;
  const [instructorId, setInstructorId] = useState(initialInstructorId);
  const [instructorError, setInstructorError] = useState('');

  const [cover, setCover] = useState(draft.cover || DEFAULT_COVER);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [coverError, setCoverError] = useState('');

  const [modules, setModules] = useState(draft.modules);
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    buildCourseSnapshot({
      title: draft.title,
      category: draft.category,
      description: draft.description,
      instructorId: initialInstructorId,
      cover: draft.cover || DEFAULT_COVER,
      modules: draft.modules,
    }),
  );
  const [moduleErrors, setModuleErrors] = useState({});
  const [modalState, setModalState] = useState(null); // { moduleId, item: object | null }
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingDraft, setDeletingDraft] = useState(false);
  const [moduleToDelete, setModuleToDelete] = useState(null);

  // Drag & Drop state
  const [armedModuleId, setArmedModuleId] = useState(null);
  const [dragModuleId, setDragModuleId] = useState(null);
  const [dropModuleId, setDropModuleId] = useState(null);
  const [armedItemId, setArmedItemId] = useState(null);
  const [dragItem, setDragItem] = useState(null); // { moduleId, itemId }
  const [dropItemId, setDropItemId] = useState(null);

  // Collapsed modules state
  const [collapsedModules, setCollapsedModules] = useState({});

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  const home = homePathFor(currentUser.role);
  const notAllowed = existing && !isAdmin && existing.instructorId !== currentUser.id;
  if ((courseId && !existing) || notAllowed) return <Navigate to={home} replace />;

  const checkCourseTitleUnique = (value) => {
    const norm = normalizeName(value);
    const dup = Boolean(norm) && courses.some((c) => c.id !== draft.id && normalizeName(c.title) === norm);
    setTitleDupError(dup ? 'Ya existe un curso con ese nombre.' : '');
    return !dup;
  };

  /* ---------- Portada ---------- */
  const handleCoverChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    const err = validateCoverFile(file);
    if (err) {
      setCoverError(err);
      return;
    }
    setCoverError('');
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const resetCoverToDefault = () => {
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverFile(null);
    setCoverPreview('');
    setCoverError('');
    setCover(DEFAULT_COVER);
  };

  /* ---------- Módulos y contenido ---------- */
  const computeModuleErrors = (nextModules) => {
    const counts = {};
    nextModules.forEach((m) => {
      const key = normalizeName(m.title);
      if (key) counts[key] = (counts[key] ?? 0) + 1;
    });
    const problems = {};
    nextModules.forEach((m) => {
      const basic = validateField(m.title, moduleTitleSchema.title);
      if (basic) {
        problems[m.id] = basic;
      } else if (counts[normalizeName(m.title)] > 1) {
        problems[m.id] = 'Ya existe un módulo con este nombre en el curso.';
      }
    });
    return problems;
  };

  const addModule = () => {
    const next = [...modules, { id: uid('m'), title: nextModuleTitle(modules), items: [] }];
    setModules(next);
    setModuleErrors(computeModuleErrors(next));
  };

  const renameModule = (moduleId, title) => {
    const next = modules.map((m) => (m.id === moduleId ? { ...m, title } : m));
    setModules(next);
    setModuleErrors(computeModuleErrors(next));
  };

  const removeModule = (moduleId) => {
    const target = modules.find((m) => m.id === moduleId);
    target?.items.forEach(cleanupItemFile);
    const next = modules.filter((m) => m.id !== moduleId);
    setModules(next);
    setModuleErrors(computeModuleErrors(next));
  };

  const openAddItemModal = (moduleId) => {
    const targetModule = modules.find((m) => m.id === moduleId);
    if (targetModule && targetModule.items.length >= MAX_MODULE_ITEMS) {
      showToast(`Cada módulo puede tener como máximo ${MAX_MODULE_ITEMS} elementos.`, 'error');
      return;
    }
    setModalState({ moduleId, item: null });
  };

  const saveContentItem = (savedItem) => {
    if (!modalState) return;
    const { moduleId, item: editingItem } = modalState;
    const targetModule = modules.find((m) => m.id === moduleId);
    if (!editingItem && targetModule && targetModule.items.length >= MAX_MODULE_ITEMS) {
      showToast(`Cada módulo puede tener como máximo ${MAX_MODULE_ITEMS} elementos.`, 'error');
      setModalState(null);
      return;
    }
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
    if (targetModule && targetItem && targetItem.type !== 'evaluacion') {
      const remaining = targetModule.items.filter((i) => i.id !== itemId);
      const hasQuiz = remaining.some((i) => i.type === 'evaluacion');
      const hasOther = remaining.some((i) => i.type !== 'evaluacion');
      if (hasQuiz && !hasOther) {
        showToast('No puedes eliminar este elemento mientras el módulo tenga un cuestionario sin otra lección o recurso.', 'error');
        return;
      }
    }
    cleanupItemFile(targetItem);
    setModules((prev) => prev.map((m) => (m.id === moduleId ? { ...m, items: m.items.filter((i) => i.id !== itemId) } : m)));
  };

  /* ---------- Drag & Drop de módulos ---------- */
  const handleModuleDragStart = (event, moduleId) => {
    if (dragItem) return;
    setDragModuleId(moduleId);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', moduleId);
  };

  const handleModuleDragOver = (event, targetModuleId) => {
    if (!dragModuleId || dragItem) return;
    event.preventDefault();
    if (dropModuleId !== targetModuleId) setDropModuleId(targetModuleId);
  };

  const handleModuleDrop = (event, targetModuleId) => {
    if (!dragModuleId || dragItem) return;
    event.preventDefault();
    setModules((prev) => reorderList(prev, dragModuleId, targetModuleId));
    setDragModuleId(null);
    setDropModuleId(null);
    setArmedModuleId(null);
  };

  const handleModuleDragEnd = () => {
    setDragModuleId(null);
    setDropModuleId(null);
    setArmedModuleId(null);
  };

  /* ---------- Drag & Drop de elementos dentro de un módulo ---------- */
  const handleItemDragStart = (event, moduleId, itemId) => {
    event.stopPropagation();
    setDragItem({ moduleId, itemId });
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', itemId);
  };

  const handleItemDragOver = (event, moduleId, targetItemId) => {
    if (!dragItem || dragItem.moduleId !== moduleId) return;
    event.preventDefault();
    event.stopPropagation();
    if (dropItemId !== targetItemId) setDropItemId(targetItemId);
  };

  const handleItemDrop = (event, moduleId, targetItemId) => {
    if (!dragItem || dragItem.moduleId !== moduleId) return;
    event.preventDefault();
    event.stopPropagation();
    setModules((prev) =>
      prev.map((m) => (m.id === moduleId ? { ...m, items: reorderList(m.items, dragItem.itemId, targetItemId) } : m)),
    );
    setDragItem(null);
    setDropItemId(null);
    setArmedItemId(null);
  };

  const handleItemDragEnd = (event) => {
    event.stopPropagation();
    setDragItem(null);
    setDropItemId(null);
    setArmedItemId(null);
  };

  /* ---------- Validación ---------- */
  const validateForDraft = () => {
    const titleErr = validateField(form.values.title, courseSchema.title);
    if (titleErr) {
      form.onBlur('title');
      document.getElementById('edit-course-title')?.focus();
      showToast('El curso debe tener un nombre válido para guardar el borrador.', 'error');
      return false;
    }
    if (!checkCourseTitleUnique(form.values.title)) {
      document.getElementById('edit-course-title')?.focus();
      showToast('Ya existe un curso con ese nombre.', 'error');
      return false;
    }
    return true;
  };

  const validateForPublish = () => {
    const errors = form.validateAll();
    const isUnique = checkCourseTitleUnique(form.values.title);

    let instErr = '';
    if (isAdmin) {
      const validInst = activeInstructors.some((u) => u.id === instructorId);
      if (!validInst) {
        instErr = activeInstructors.length === 0
          ? 'No hay instructores activos registrados. Crea un instructor en el Panel Admin antes de publicar.'
          : 'Para publicar el curso debes asignar obligatoriamente a un usuario instructor.';
      }
    }
    setInstructorError(instErr);

    const moduleProblems = computeModuleErrors(modules);
    setModuleErrors(moduleProblems);

    const firstField = FIELDS.find((name) => errors[name]);
    const firstModule = Object.keys(moduleProblems)[0];

    if (firstField || !isUnique) {
      document.getElementById(`edit-course-${firstField || 'title'}`)?.focus();
      showToast(!isUnique ? 'Ya existe un curso con ese nombre.' : 'Revise los campos marcados en rojo.', 'error');
      return false;
    }
    if (instErr) {
      document.getElementById('edit-course-instructor')?.focus();
      showToast(instErr, 'error');
      return false;
    }
    if (modules.length === 0) {
      showToast('El curso debe tener como mínimo un módulo.', 'error');
      return false;
    }
    if (firstModule) {
      document.getElementById(`module-title-${firstModule}`)?.focus();
      showToast('Revise los nombres de los módulos.', 'error');
      return false;
    }

    const seenItemTitles = new Set();
    for (const module of modules) {
      if (module.items.length === 0) {
        showToast(`El módulo "${module.title}" debe tener al menos un elemento.`, 'error');
        return false;
      }
      if (module.items.length > MAX_MODULE_ITEMS) {
        showToast(`El módulo "${module.title}" no puede tener más de ${MAX_MODULE_ITEMS} elementos.`, 'error');
        return false;
      }
      if (!module.items.some((i) => i.type !== 'evaluacion')) {
        showToast(`El módulo "${module.title}" necesita al menos una lección o recurso además del cuestionario.`, 'error');
        return false;
      }
      for (const item of module.items) {
        const key = normalizeName(item.title);
        if (seenItemTitles.has(key)) {
          showToast(`El elemento "${item.title}" está repetido dentro del curso.`, 'error');
          return false;
        }
        seenItemTitles.add(key);

        if (item.type === 'evaluacion') {
          if (item.isDraft) {
            showToast(`El cuestionario "${item.title}" está en borrador. Finalízalo antes de continuar.`, 'error');
            return false;
          }
          if (item.durationMinutes != null) {
            const dErr = validateQuizDuration(item.durationMinutes);
            if (dErr) {
              showToast(`En "${item.title}": ${dErr}`, 'error');
              return false;
            }
          }
          const qErr = validateQuizQuestions(item.questions);
          if (qErr) {
            showToast(`En "${item.title}": ${qErr}`, 'error');
            return false;
          }
        }
      }
    }

    return true;
  };

  const resolveCoverBeforeSave = async () => {
    let nextCover = cover;
    const oldCustomPath = extractStoragePath(draft.cover, COVERS_BUCKET);

    if (coverFile) {
      const uploaded = await uploadCourseFile({ bucket: COVERS_BUCKET, courseId: draft.id, file: coverFile });
      nextCover = uploaded.publicUrl;
      if (oldCustomPath) {
        await removeCourseFile(COVERS_BUCKET, oldCustomPath);
      }
      setCover(nextCover);
      setCoverFile(null);
      if (coverPreview) URL.revokeObjectURL(coverPreview);
      setCoverPreview('');
    } else if (nextCover === DEFAULT_COVER && oldCustomPath) {
      await removeCourseFile(COVERS_BUCKET, oldCustomPath);
    }

    return nextCover;
  };

  const buildCourse = (changes, resolvedCover) => {
    const clean = form.getCleanValues();
    const instructor = isAdmin ? assignableUsers.find((u) => u.id === instructorId) : null;
    return {
      ...draft,
      title: clean.title,
      category: clean.category || 'Programación',
      description: clean.description,
      cover: resolvedCover,
      instructorId: isAdmin ? (instructor?.id ?? currentUser.id) : currentUser.id,
      instructorName: isAdmin ? (instructor?.name ?? currentUser.name) : currentUser.name,
      modules: modules.map((m) => ({ ...m, title: m.title.trim() })),
      ...changes,
    };
  };

  const syncSavedState = (saved) => {
    const cloned = JSON.parse(JSON.stringify(saved));
    setDraft(cloned);
    form.reset({ title: cloned.title, category: cloned.category, description: cloned.description });
    setModules(cloned.modules);
    setCover(cloned.cover || DEFAULT_COVER);
    const nextInstructorId = isAdmin ? (cloned.instructorId || currentUser.id) : cloned.instructorId;
    setInstructorId(nextInstructorId);
    setSavedSnapshot(
      buildCourseSnapshot({
        title: cloned.title,
        category: cloned.category,
        description: cloned.description,
        instructorId: nextInstructorId,
        cover: cloned.cover || DEFAULT_COVER,
        modules: cloned.modules,
      }),
    );
  };

  const currentSnapshot = buildCourseSnapshot({
    title: form.values.title,
    category: form.values.category,
    description: form.values.description,
    instructorId,
    cover,
    modules,
  });
  const hasChanges = Boolean(coverFile) || currentSnapshot !== savedSnapshot;
  const hasSavedDraft = Boolean(existing);
  const isPublished = existing?.status === 'PUBLICADO';
  const alreadyPendingApproval =
    !isAdmin &&
    ((existing?.status === 'PENDIENTE' && existing?.pendingAction === 'PUBLICACION') ||
      (existing?.status === 'EN_EDICION' && existing?.pendingAction === 'APROBACION_EDICION'));
  const submitDisabled =
    saving ||
    isPublished ||
    (!isAdmin && (!hasSavedDraft || (alreadyPendingApproval && !hasChanges)));
  const disableAlreadyRequested = existing?.pendingAction === 'DESHABILITACION';
  const deleteAlreadyRequested = existing?.pendingAction === 'ELIMINACION';

  const saveDraft = async () => {
    if (!hasChanges) {
      showToast('No hay cambios por guardar en el borrador.', 'info');
      return;
    }
    if (!validateForDraft()) return;
    setSaving(true);
    try {
      const resolvedCover = await resolveCoverBeforeSave();

      let draftStatus = 'BORRADOR';
      let draftPendingAction = null;

      if (existing) {
        if (existing.status === 'PUBLICADO' || existing.status === 'EN_EDICION') {
          draftStatus = 'EN_EDICION';
        } else if (existing.status === 'PENDIENTE' || existing.status === 'DESHABILITADO') {
          draftStatus = existing.status;
          draftPendingAction = existing.pendingAction;
        }
      }

      const saved = await saveCourse(buildCourse({ status: draftStatus, pendingAction: draftPendingAction }, resolvedCover));
      syncSavedState(saved);
      showToast('Borrador guardado correctamente.');
      if (!courseId) {
        navigate(`/editor/${saved.id}`, { replace: true });
      }
    } catch (error) {
      showToast(error?.message || 'No se pudo guardar el borrador.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const submitForPublish = async () => {
    if (isPublished) {
      showToast('Este curso ya se encuentra publicado. Guarda un borrador con tus cambios antes de continuar.', 'info');
      return;
    }
    if (!isAdmin && !hasSavedDraft) {
      showToast('Debes guardar un borrador del curso antes de solicitar su aprobación.', 'error');
      return;
    }
    if (!validateForPublish()) return;
    setSaving(true);
    try {
      const resolvedCover = await resolveCoverBeforeSave();
      let saved;
      if (isAdmin) {
        saved = await saveCourse(buildCourse({ status: 'PUBLICADO', pendingAction: null }, resolvedCover));
        showToast('Curso publicado en la plataforma.');
      } else {
        const isEditOfPublished = existing && (existing.status === 'PUBLICADO' || existing.status === 'EN_EDICION');
        const nextStatus = isEditOfPublished ? 'EN_EDICION' : 'PENDIENTE';
        const nextPendingAction = isEditOfPublished ? 'APROBACION_EDICION' : 'PUBLICACION';
        const course = buildCourse({ status: nextStatus, pendingAction: nextPendingAction }, resolvedCover);
        saved = await saveCourse(course);
        await notifyAdmins(
          `Solicitud de aprobación: el instructor "${currentUser?.name ?? 'desconocido'}" solicita aprobar "${course.title}".`,
        );
        await addNotification(`Solicitud enviada al Administrador para publicar "${course.title}".`, currentUser.id);
        showToast('Solicitud de aprobación enviada al administrador.');
      }
      syncSavedState(saved);
      if (!courseId) {
        navigate(`/editor/${saved.id}`, { replace: true });
      }
    } catch (error) {
      showToast(error?.message || 'No se pudo guardar el curso.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const requestDisable = async () => {
    if (!existing) return;
    setSaving(true);
    try {
      await requestDisableCourse(existing.id);
      setDraft((prev) => ({ ...prev, pendingAction: 'DESHABILITACION' }));
      showToast('Solicitud de deshabilitar enviada al administrador.');
    } catch (error) {
      showToast(error?.message || 'No se pudo enviar la solicitud.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDelete = async () => {
    if (!existing) return;
    setSaving(true);
    try {
      await requestDeleteCourse(existing.id);
      setDraft((prev) => ({ ...prev, pendingAction: 'ELIMINACION' }));
      showToast('Solicitud de eliminación enviada al administrador.');
    } catch (error) {
      showToast(error?.message || 'No se pudo enviar la solicitud.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDraft = async () => {
    if (!existing) return;
    setDeletingDraft(true);
    try {
      await deleteCourse(existing.id);
      showToast('Borrador eliminado correctamente.');
      navigate(home);
    } catch (error) {
      showToast(error?.message || 'No se pudo eliminar el borrador.', 'error');
      setDeletingDraft(false);
      setConfirmDelete(false);
    }
  };

  const canRequestDisable = existing && !isAdmin && (existing.status === 'PUBLICADO' || existing.status === 'EN_EDICION');
  const canRequestDelete = existing && !isAdmin && (existing.status === 'PUBLICADO' || existing.status === 'EN_EDICION' || existing.status === 'DESHABILITADO');
  const canDeleteDraft = existing && existing.status === 'BORRADOR';

  const fieldProps = (name) => ({
    id: `edit-course-${name}`,
    label: courseSchema[name].label,
    hint: courseSchema[name].hint,
    example: courseSchema[name].example,
    error: name === 'title' ? (form.errors.title || titleDupError) : form.errors[name],
  });
  const bind = (name) => ({
    value: form.values[name],
    onChange: (event) => {
      form.setValue(name, event.target.value);
      if (name === 'title') checkCourseTitleUnique(event.target.value);
    },
    onBlur: () => {
      form.onBlur(name);
      if (name === 'title') checkCourseTitleUnique(form.values.title);
    },
  });

  const modalModule = modalState ? modules.find((m) => m.id === modalState.moduleId) : null;
  const canAddQuizToModalModule = modalModule
    ? modalModule.items.some((i) => i.type !== 'evaluacion' && i.id !== modalState?.item?.id)
    : false;
  const existingItemTitles = modules
    .flatMap((m) => m.items)
    .filter((i) => i.id !== modalState?.item?.id)
    .map((i) => normalizeName(i.title));

  const displayCoverSrc = coverPreview || courseCover({ cover });

  return (
    <section className="space-y-6">
      <div>
        <button
          type="button"
          disabled={saving}
          onClick={() => navigate(home)}
          className="inline-flex items-center gap-1.5 border bg-white hover:bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition disabled:opacity-50"
        >
          <i className="fa-solid fa-arrow-left"></i> Volver
        </button>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 space-y-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 border-b pb-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl font-bold text-uleam-red flex items-center gap-2">
              <i className="fa-solid fa-pen-to-square"></i>
              <span>{existing ? 'Editar curso' : 'Crear curso'}</span>
            </h2>
            {existing && (() => {
              const [badgeClass, badgeLabel] = EDITOR_STATUS_BADGE[existing.status] ?? EDITOR_STATUS_BADGE.BORRADOR;
              return (
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded ${badgeClass}`}>
                  {badgeLabel}
                </span>
              );
            })()}
          </div>
          <div className="flex flex-wrap gap-2">
            {canDeleteDraft && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDelete(true)}
                className="border border-red-600 text-red-600 hover:bg-red-50 px-3 py-1.5 rounded text-xs font-bold disabled:opacity-50"
              >
                <i className="fa-solid fa-trash mr-1"></i> Eliminar borrador
              </button>
            )}
            <button
              type="button"
              disabled={saving || !hasChanges}
              onClick={saveDraft}
              title={!hasChanges ? 'Realiza algún cambio para guardar el borrador.' : undefined}
              className="bg-gray-600 hover:bg-gray-700 text-white px-3 py-1.5 rounded text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Guardando...' : 'Guardar Borrador'}
            </button>
            <button
              type="button"
              disabled={submitDisabled}
              onClick={submitForPublish}
              title={
                isPublished
                  ? 'El curso ya está publicado. Guarda un borrador con nuevos cambios si deseas actualizarlo.'
                  : !isAdmin && !hasSavedDraft
                    ? 'Primero debes guardar un borrador del curso.'
                    : alreadyPendingApproval && !hasChanges
                      ? 'Ya enviaste una solicitud de aprobación para la versión actual.'
                      : undefined
              }
              className="bg-uleam-red hover:bg-uleam-redHover text-white px-3 py-1.5 rounded text-xs font-bold shadow disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving
                ? 'Guardando...'
                : isAdmin
                  ? 'Publicar'
                  : alreadyPendingApproval && !hasChanges
                    ? 'Aprobación solicitada'
                    : 'Solicitar Aprobación'}
            </button>
            {canRequestDisable && (
              <button
                type="button"
                disabled={saving || disableAlreadyRequested}
                onClick={requestDisable}
                className="bg-red-800 hover:bg-red-900 text-white px-3 py-1.5 rounded text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {disableAlreadyRequested ? 'Deshabilitación solicitada' : 'Solicitar deshabilitación'}
              </button>
            )}
            {canRequestDelete && (
              <button
                type="button"
                disabled={saving || deleteAlreadyRequested}
                onClick={handleRequestDelete}
                className="bg-red-900 hover:bg-red-950 text-white px-3 py-1.5 rounded text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <i className="fa-solid fa-trash mr-1"></i>{' '}
                {deleteAlreadyRequested ? 'Eliminación solicitada' : 'Solicitar eliminación'}
              </button>
            )}
          </div>
        </div>

        {!isAdmin && !hasSavedDraft && (
          <p className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-md px-3 py-2 flex items-center gap-2">
            <i className="fa-solid fa-circle-info"></i>
            <span>Guarda primero un borrador del curso para habilitar el envío de solicitud de aprobación.</span>
          </p>
        )}

        {existing?.status === 'PENDIENTE' && !isAdmin && (
          <p className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-md px-3 py-2 flex items-center gap-2">
            <i className="fa-solid fa-clock"></i>
            <span>Este curso está pendiente de aprobación por el administrador.</span>
          </p>
        )}

        {existing?.status === 'EN_EDICION' && !isAdmin && (
          <p className="text-xs bg-blue-50 border border-blue-200 text-blue-800 rounded-md px-3 py-2">
            {existing.pendingAction === 'APROBACION_EDICION'
              ? 'Este curso tiene una solicitud de aprobación de edición pendiente ante el Administrador.'
              : 'Este curso está en edición. Los cambios se aplicarán al solicitar aprobación.'}
          </p>
        )}

        <form onSubmit={(event) => event.preventDefault()} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field {...fieldProps('title')} className="md:col-span-2">
              {(a11y) => <input type="text" {...a11y} {...bind('title')} className={inputClass(form.errors.title || titleDupError)} />}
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
            <Field
              id="edit-course-instructor"
              label="Instructor Asignado"
              hint="Por defecto se te asigna para guardar borradores. Para publicar, debes asignar un usuario instructor."
              error={instructorError}
            >
              {(a11y) => (
                <select
                  {...a11y}
                  value={instructorId}
                  onChange={(event) => {
                    setInstructorId(event.target.value);
                    setInstructorError('');
                  }}
                  className={inputClass(instructorError, 'bg-white')}
                >
                  <option value="">Seleccione un instructor...</option>
                  {assignableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email}){u.role === 'admin' ? ' — Administrador' : ''}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          )}
          {isAdmin && activeInstructors.length === 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
              No hay usuarios con el rol Instructor activos. Puedes guardar este curso como borrador, pero necesitarás un instructor en el Panel Admin para poder publicarlo.
            </p>
          )}

          <Field {...fieldProps('description')}>
            {(a11y) => <textarea rows={3} placeholder="Descripción amplia del programa de capacitación..." {...a11y} {...bind('description')} className={inputClass(form.errors.description)} />}
          </Field>

          <div>
            <p className="block text-xs font-bold text-gray-700 mb-1.5">Portada del curso (Imagen)</p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <img src={displayCoverSrc} alt="Portada del curso" className="w-44 h-28 object-cover rounded-md border bg-gray-50 shrink-0" />
              <div className="space-y-2 flex-1">
                <input
                  type="file"
                  accept={COVER_ACCEPT}
                  disabled={saving}
                  onChange={handleCoverChange}
                  aria-label="Subir imagen de portada"
                  className="block w-full max-w-md text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-red-50 file:text-uleam-red hover:file:bg-red-100 border rounded-md p-1"
                />
                {coverError && <p className="text-xs text-red-600 font-medium">{coverError}</p>}
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-[11px] text-gray-500">Formatos permitidos: JPG, PNG, WebP (máx. 10 MB).</p>
                  {(cover !== DEFAULT_COVER || coverFile) && (
                    <button type="button" onClick={resetCoverToDefault} className="text-[11px] font-bold text-uleam-red hover:underline">
                      Restaurar portada por defecto
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Módulos */}
        <div className="border-t border-gray-200 pt-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
            <div>
              <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                <i className="fa-solid fa-layer-group text-uleam-red"></i>
                <span>Módulos del Curso</span>
                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded border font-bold">
                  {modules.length} {modules.length === 1 ? 'módulo' : 'módulos'}
                </span>
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Arrastra desde el ícono <i className="fa-solid fa-grip-vertical mx-0.5 text-gray-400"></i> para reordenar módulos o elementos.
              </p>
            </div>
            <button
              type="button"
              onClick={addModule}
              className="bg-uleam-red hover:bg-uleam-redHover text-white px-3.5 py-2 rounded-lg text-xs font-bold shadow flex items-center gap-1.5 self-start sm:self-auto transition"
            >
              <i className="fa-solid fa-plus"></i> Agregar módulo
            </button>
          </div>

          <div className="space-y-4">
            {modules.length === 0 && (
              <div className="text-center py-8 px-4 bg-gray-50 rounded-xl border border-dashed border-gray-300 space-y-2">
                <i className="fa-solid fa-layer-group text-3xl text-gray-300"></i>
                <p className="text-xs font-medium text-gray-500">Este curso aún no tiene módulos.</p>
                <button
                  type="button"
                  onClick={addModule}
                  className="bg-uleam-red hover:bg-uleam-redHover text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow inline-flex items-center gap-1.5 transition"
                >
                  <i className="fa-solid fa-plus"></i> Agregar primer módulo
                </button>
              </div>
            )}

            {modules.map((module) => {
              const isDropTarget = dropModuleId === module.id && dragModuleId !== module.id;
              const isCollapsed = Boolean(collapsedModules[module.id]);
              const itemCount = module.items.length;
              return (
                <div
                  key={module.id}
                  draggable={armedModuleId === module.id}
                  onDragStart={(event) => handleModuleDragStart(event, module.id)}
                  onDragOver={(event) => handleModuleDragOver(event, module.id)}
                  onDrop={(event) => handleModuleDrop(event, module.id)}
                  onDragEnd={handleModuleDragEnd}
                  className={`bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm transition ${
                    isDropTarget ? 'border-uleam-red ring-2 ring-red-200' : ''
                  } ${dragModuleId === module.id ? 'opacity-60' : ''}`}
                >
                  <div className="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-start gap-2.5">
                    <span
                      onMouseDown={() => setArmedModuleId(module.id)}
                      onMouseUp={() => setArmedModuleId(null)}
                      title="Arrastra para mover este módulo"
                      aria-label={`Mover ${module.title}`}
                      className="text-gray-400 hover:text-gray-700 cursor-grab active:cursor-grabbing p-1.5 mt-1 rounded hover:bg-gray-200/60 transition select-none shrink-0"
                    >
                      <i className="fa-solid fa-grip-vertical"></i>
                    </span>
                    <div className="flex-1 min-w-0">
                      <input
                        id={`module-title-${module.id}`}
                        type="text"
                        value={module.title}
                        onChange={(event) => renameModule(module.id, event.target.value)}
                        className={inputClass(moduleErrors[module.id], 'bg-white font-bold text-gray-800')}
                      />
                      {moduleErrors[module.id] && (
                        <p className="text-xs text-red-600 font-medium mt-1">{moduleErrors[module.id]}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <span className="hidden sm:inline-block text-[11px] font-bold text-gray-500 bg-white border border-gray-200 px-2 py-1 rounded-md">
                        {itemCount}/{MAX_MODULE_ITEMS} {itemCount === 1 ? 'elemento' : 'elementos'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCollapsedModules((prev) => ({ ...prev, [module.id]: !prev[module.id] }))}
                        className="w-8 h-8 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-gray-600 flex items-center justify-center text-xs transition"
                        title={isCollapsed ? 'Expandir módulo' : 'Contraer módulo'}
                        aria-label={isCollapsed ? `Expandir ${module.title}` : `Contraer ${module.title}`}
                        aria-expanded={!isCollapsed}
                      >
                        <i className={`fa-solid ${isCollapsed ? 'fa-chevron-down' : 'fa-chevron-up'}`}></i>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModuleToDelete(module)}
                        className="w-8 h-8 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 flex items-center justify-center text-xs transition"
                        title="Eliminar módulo"
                        aria-label={`Eliminar ${module.title}`}
                      >
                        <i className="fa-solid fa-trash-can"></i>
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <>
                      <div className="divide-y divide-gray-100 bg-white">
                        {itemCount === 0 && (
                          <p className="px-4 py-5 text-center text-xs text-gray-400 italic">
                            Este módulo aún no tiene contenido. Agrega una lección, recurso o evaluación.
                          </p>
                        )}
                        {module.items.map((item) => {
                          const isItemDropTarget = dropItemId === item.id && dragItem?.itemId !== item.id;
                          const isDraggingItem = dragItem?.itemId === item.id;
                          return (
                            <div
                              key={item.id}
                              draggable={armedItemId === item.id}
                              onDragStart={(event) => handleItemDragStart(event, module.id, item.id)}
                              onDragOver={(event) => handleItemDragOver(event, module.id, item.id)}
                              onDrop={(event) => handleItemDrop(event, module.id, item.id)}
                              onDragEnd={handleItemDragEnd}
                              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50 transition ${
                                isItemDropTarget ? 'bg-red-50/40 ring-2 ring-inset ring-uleam-red' : ''
                              } ${isDraggingItem ? 'opacity-60' : ''}`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  onMouseDown={() => setArmedItemId(item.id)}
                                  onMouseUp={() => setArmedItemId(null)}
                                  title="Arrastra para mover este elemento"
                                  aria-label={`Mover ${item.title}`}
                                  className="text-gray-400 hover:text-gray-700 cursor-grab active:cursor-grabbing p-1.5 rounded hover:bg-gray-200/60 transition select-none shrink-0"
                                >
                                  <i className="fa-solid fa-grip-vertical"></i>
                                </span>
                                <ItemTypeIcon item={item} />
                                <div className="min-w-0">
                                  <p className="font-bold text-xs sm:text-sm text-gray-800 truncate">{item.title}</p>
                                  <ItemBadge item={item} />
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 pl-8 sm:pl-0">
                                <button
                                  type="button"
                                  onClick={() => setModalState({ moduleId: module.id, item })}
                                  className="border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
                                >
                                  <i className="fa-solid fa-pen-to-square"></i>
                                  <span>Editar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeItem(module.id, item.id)}
                                  className="border border-red-200 bg-white hover:bg-red-50 hover:border-red-300 text-red-600 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition"
                                >
                                  <i className="fa-solid fa-trash-can"></i>
                                  <span>Quitar</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="bg-gray-50 border-t border-gray-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={itemCount >= MAX_MODULE_ITEMS}
                          onClick={() => openAddItemModal(module.id)}
                          className="border border-uleam-red text-uleam-red bg-white hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition"
                        >
                          <i className="fa-solid fa-circle-plus"></i>
                          <span>Agregar contenido o evaluación</span>
                        </button>
                        {itemCount >= MAX_MODULE_ITEMS && (
                          <span className="text-[11px] text-amber-700 font-semibold">
                            Límite máximo de {MAX_MODULE_ITEMS} elementos por módulo alcanzado.
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {modalState && (
        <AddContentModal
          key={`${modalState.moduleId}-${modalState.item?.id ?? 'new'}`}
          courseId={draft.id}
          initialItem={modalState.item}
          canAddQuiz={canAddQuizToModalModule}
          existingItemTitles={existingItemTitles}
          onClose={() => setModalState(null)}
          onSave={saveContentItem}
        />
      )}

      {confirmDelete && existing && (
        <DeleteDraftModal
          title={existing.title}
          deleting={deletingDraft}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={handleDeleteDraft}
        />
      )}

      {moduleToDelete && (
        <DeleteModuleModal
          module={moduleToDelete}
          onCancel={() => setModuleToDelete(null)}
          onConfirm={() => {
            removeModule(moduleToDelete.id);
            setModuleToDelete(null);
          }}
        />
      )}
    </section>
  );
}