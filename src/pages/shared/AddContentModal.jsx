import { useState } from 'react';
import Field, { inputClass } from '../../components/Field';
import Modal from '../../components/Modal';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { removeCourseFile, RESOURCES_BUCKET, uploadCourseFile, VIDEOS_BUCKET } from '../../services/supabaseStorage';
import { uid } from '../../utils/ids';
import {
  DEFAULT_QUIZ_DURATION_MINUTES,
  formatQuizDuration,
  MAX_QUIZ_DURATION_MINUTES,
  MIN_QUIZ_DURATION_MINUTES,
  normalizeName,
  validateQuizDuration,
  validateQuizQuestions,
} from '../../utils/quiz';
import {
  formatFileSize,
  RESOURCE_ACCEPT,
  validateExternalUrl,
  validateResourceFile,
  validateVideoFile,
  VIDEO_ACCEPT,
} from '../../validation/files';
import { contentItemSchema } from '../../validation/schemas';
import QuizEditorFields, { createEmptyQuestion } from './QuizEditorFields';

const TYPES = [
  { value: 'leccion', icon: 'fa-video', box: 'bg-red-100 text-uleam-red', title: 'Lección (Video / Clase)', text: 'Sube un video explicativo de la clase', label: 'la lección' },
  { value: 'recurso', icon: 'fa-file-arrow-down', box: 'bg-blue-100 text-blue-600', title: 'Recurso (Archivo o Enlace Web)', text: 'Word, Excel, PDF, JPG, PNG o enlace externo (Drive)', label: 'el recurso' },
  { value: 'evaluacion', icon: 'fa-list-check', box: 'bg-green-100 text-uleam-green', title: 'Evaluación (Cuestionario)', text: 'Cuestionario de selección múltiple (mínimo 5 preguntas)', label: 'la evaluación' },
];

function stripExtension(name = '') {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

// Agregar o editar un elemento dentro de un módulo (lección, recurso o cuestionario)
export default function AddContentModal({
  courseId,
  initialItem = null,
  existingItemTitles = [],
  canAddQuiz = true,
  onSave,
  onClose,
}) {
  const { showToast } = useToast();
  const isEditing = Boolean(initialItem);

  const [type, setType] = useState(initialItem?.type ?? null);
  const form = useForm({ title: initialItem?.title ?? '' }, contentItemSchema);
  const [duplicateError, setDuplicateError] = useState('');

  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState('');

  const [resourceKind, setResourceKind] = useState(
    initialItem?.resourceKind || (initialItem?.externalUrl ? 'link' : 'file'),
  );
  const [externalUrl, setExternalUrl] = useState(initialItem?.externalUrl ?? '');
  const [urlError, setUrlError] = useState('');

  const [durationMinutes, setDurationMinutes] = useState(() =>
    initialItem?.type === 'evaluacion' && initialItem?.durationMinutes != null
      ? String(initialItem.durationMinutes)
      : String(DEFAULT_QUIZ_DURATION_MINUTES),
  );
  const [durationError, setDurationError] = useState('');
  const [questions, setQuestions] = useState(() =>
    initialItem?.type === 'evaluacion' && Array.isArray(initialItem.questions)
      ? JSON.parse(JSON.stringify(initialItem.questions))
      : [createEmptyQuestion()],
  );
  const [quizError, setQuizError] = useState('');

  const [uploading, setUploading] = useState(false);

  const selected = TYPES.find((t) => t.value === type);

  const validateTitleWithUniqueness = () => {
    const errors = form.validateAll();
    if (Object.keys(errors).length > 0) return false;
    const norm = normalizeName(form.values.title);
    if (existingItemTitles.includes(norm)) {
      setDuplicateError('Ya existe un elemento con este nombre en el curso.');
      return false;
    }
    setDuplicateError('');
    return true;
  };

  const handleTitleChange = (value) => {
    form.setValue('title', value);
    if (existingItemTitles.includes(normalizeName(value))) {
      setDuplicateError('Ya existe un elemento con este nombre en el curso.');
    } else {
      setDuplicateError('');
    }
  };

  const handleVideoChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (!file) {
      setFileError('');
      return;
    }
    const err = validateVideoFile(file);
    setFileError(err);
    if (!err && !form.values.title.trim()) {
      handleTitleChange(stripExtension(file.name).slice(0, 80));
    }
  };

  const handleResourceFileChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    setSelectedFile(file);
    if (!file) {
      setFileError('');
      return;
    }
    const err = validateResourceFile(file);
    setFileError(err);
    if (!err && !form.values.title.trim()) {
      handleTitleChange(file.name.slice(0, 80));
    }
  };

  const handleResourceKindChange = (nextKind) => {
    setResourceKind(nextKind);
    setFileError('');
    setUrlError('');
  };

  const handleSaveQuizDraft = () => {
    if (!validateTitleWithUniqueness()) return;
    const dErr = validateQuizDuration(durationMinutes);
    if (dErr) {
      setDurationError(dErr);
      return;
    }
    setDurationError('');
    onSave({
      id: initialItem?.id ?? uid('i'),
      type: 'evaluacion',
      title: form.getCleanValues().title,
      durationMinutes: Number(durationMinutes),
      isDraft: true,
      questions,
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validateTitleWithUniqueness()) return;

    const cleanTitle = form.getCleanValues().title;

    if (type === 'evaluacion') {
      const dErr = validateQuizDuration(durationMinutes);
      if (dErr) {
        setDurationError(dErr);
        return;
      }
      setDurationError('');

      const qErr = validateQuizQuestions(questions);
      if (qErr) {
        setQuizError(qErr);
        return;
      }
      setQuizError('');
      onSave({
        id: initialItem?.id ?? uid('i'),
        type: 'evaluacion',
        title: cleanTitle,
        durationMinutes: Number(durationMinutes),
        isDraft: false,
        questions,
      });
      return;
    }

    if (type === 'leccion') {
      const hasExistingVideo = Boolean(initialItem?.videoUrl);
      if (!selectedFile && !hasExistingVideo) {
        setFileError('Selecciona un video para subir en la lección.');
        return;
      }
      if (selectedFile) {
        const err = validateVideoFile(selectedFile);
        if (err) {
          setFileError(err);
          return;
        }
      }

      setUploading(true);
      try {
        let videoMeta = {
          videoUrl: initialItem?.videoUrl ?? '',
          filePath: initialItem?.filePath ?? '',
          fileName: initialItem?.fileName ?? '',
          mimeType: initialItem?.mimeType ?? '',
          fileSize: initialItem?.fileSize ?? 0,
        };

        if (selectedFile) {
          const uploaded = await uploadCourseFile({ bucket: VIDEOS_BUCKET, courseId, file: selectedFile });
          if (initialItem?.filePath) {
            await removeCourseFile(VIDEOS_BUCKET, initialItem.filePath);
          }
          videoMeta = {
            videoUrl: uploaded.publicUrl,
            filePath: uploaded.filePath,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType,
            fileSize: uploaded.fileSize,
          };
        }

        onSave({
          id: initialItem?.id ?? uid('i'),
          type: 'leccion',
          title: cleanTitle,
          ...videoMeta,
        });
      } catch (error) {
        showToast(error?.message || 'No se pudo subir el video.', 'error');
      } finally {
        setUploading(false);
      }
      return;
    }

    if (type === 'recurso') {
      if (resourceKind === 'link') {
        const err = validateExternalUrl(externalUrl);
        if (err) {
          setUrlError(err);
          return;
        }
        if (initialItem?.filePath) {
          await removeCourseFile(RESOURCES_BUCKET, initialItem.filePath);
        }
        onSave({
          id: initialItem?.id ?? uid('i'),
          type: 'recurso',
          title: cleanTitle,
          resourceKind: 'link',
          externalUrl: externalUrl.trim(),
          fileUrl: '',
          filePath: '',
          fileName: '',
          mimeType: '',
          fileSize: 0,
        });
        return;
      }

      const hasExistingFile = Boolean(initialItem?.fileUrl);
      if (!selectedFile && !hasExistingFile) {
        setFileError('Selecciona un archivo (Word, Excel, PDF, JPG o PNG).');
        return;
      }
      if (selectedFile) {
        const err = validateResourceFile(selectedFile);
        if (err) {
          setFileError(err);
          return;
        }
      }

      setUploading(true);
      try {
        let fileMeta = {
          fileUrl: initialItem?.fileUrl ?? '',
          filePath: initialItem?.filePath ?? '',
          fileName: initialItem?.fileName ?? '',
          mimeType: initialItem?.mimeType ?? '',
          fileSize: initialItem?.fileSize ?? 0,
        };

        if (selectedFile) {
          const uploaded = await uploadCourseFile({ bucket: RESOURCES_BUCKET, courseId, file: selectedFile });
          if (initialItem?.filePath) {
            await removeCourseFile(RESOURCES_BUCKET, initialItem.filePath);
          }
          fileMeta = {
            fileUrl: uploaded.publicUrl,
            filePath: uploaded.filePath,
            fileName: uploaded.fileName,
            mimeType: uploaded.mimeType,
            fileSize: uploaded.fileSize,
          };
        }

        onSave({
          id: initialItem?.id ?? uid('i'),
          type: 'recurso',
          title: cleanTitle,
          resourceKind: 'file',
          externalUrl: '',
          ...fileMeta,
        });
      } catch (error) {
        showToast(error?.message || 'No se pudo subir el archivo.', 'error');
      } finally {
        setUploading(false);
      }
    }
  };

  const titleError = form.errors.title || duplicateError;

  return (
    <Modal onClose={uploading ? undefined : onClose} labelledBy="add-content-title">
      <div className={`bg-white rounded-xl shadow-2xl w-full p-6 space-y-4 border border-gray-200 max-h-[92vh] overflow-y-auto ${type === 'evaluacion' ? 'max-w-3xl' : 'max-w-lg'}`}>
        {!selected ? (
          <>
            <h3 id="add-content-title" className="font-bold text-base text-gray-800 border-b pb-2">Elija un elemento para agregar</h3>
            <div className="grid grid-cols-1 gap-3">
              {TYPES.map((t) => {
                const disabled = t.value === 'evaluacion' && !canAddQuiz;
                return (
                  <button
                    key={t.value}
                    type="button"
                    disabled={disabled}
                    onClick={() => setType(t.value)}
                    className={`p-3 border rounded-lg flex items-center space-x-3 text-left transition ${
                      disabled ? 'opacity-50 cursor-not-allowed bg-gray-50' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${t.box}`}>
                      <i className={`fa-solid ${t.icon}`}></i>
                    </div>
                    <div>
                      <p className="font-bold text-sm text-gray-800">{t.title}</p>
                      <p className="text-xs text-gray-500">
                        {disabled
                          ? 'Primero agrega al menos una lección o un recurso en este módulo.'
                          : t.text}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            <button type="button" onClick={onClose} className="w-full py-2 border rounded-lg text-xs font-bold text-gray-600">Cancelar</button>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <h3 id="add-content-title" className="font-bold text-base text-gray-800 border-b pb-2">
              {isEditing ? `Editar ${selected.label}` : `Agregar ${selected.label}`}
            </h3>

            <Field id="content-title" label="Título" error={titleError} hint={contentItemSchema.title.hint} example={contentItemSchema.title.example}>
              {(a11y) => (
                <input
                  type="text"
                  autoFocus
                  {...a11y}
                  value={form.values.title}
                  onChange={(event) => handleTitleChange(event.target.value)}
                  onBlur={() => form.onBlur('title')}
                  className={inputClass(titleError)}
                />
              )}
            </Field>

            {type === 'leccion' && (
              <div className="space-y-2">
                <label htmlFor="lesson-video-file" className="block text-xs font-bold text-gray-700">
                  Video de la lección
                </label>
                {initialItem?.videoUrl && !selectedFile && (
                  <p className="text-xs bg-gray-50 border rounded-md px-3 py-2 text-gray-700 flex items-center justify-between gap-2">
                    <span className="truncate">
                      <i className="fa-solid fa-film text-uleam-red mr-1.5"></i>
                      Actual: <strong>{initialItem.fileName || 'Video cargado'}</strong>
                      {initialItem.fileSize ? ` (${formatFileSize(initialItem.fileSize)})` : ''}
                    </span>
                  </p>
                )}
                <input
                  id="lesson-video-file"
                  type="file"
                  accept={VIDEO_ACCEPT}
                  disabled={uploading}
                  onChange={handleVideoChange}
                  className="block w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-red-50 file:text-uleam-red hover:file:bg-red-100 border rounded-md p-1.5"
                />
                {selectedFile && !fileError && (
                  <p className="text-xs text-green-700 font-medium">
                    Listo para subir: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                  </p>
                )}
                {fileError && <p className="text-xs text-red-600 font-medium">{fileError}</p>}
                <p className="text-[11px] text-gray-400">
                  Formatos: MP4, WebM, OGG, MOV. Máximo 50 MB (plan gratis de Supabase). Para videos más pesados, súbelo a Google Drive y agrégalo como Recurso con enlace web.
                </p>
              </div>
            )}

            {type === 'recurso' && (
              <div className="space-y-3">
                <div>
                  <span className="block text-xs font-bold text-gray-700 mb-1.5">Tipo de recurso</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => handleResourceKindChange('file')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                        resourceKind === 'file'
                          ? 'bg-blue-50 border-blue-500 text-blue-700'
                          : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <i className="fa-solid fa-file-arrow-up"></i> Subir archivo
                    </button>
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => handleResourceKindChange('link')}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border transition flex items-center justify-center gap-1.5 ${
                        resourceKind === 'link'
                          ? 'bg-blue-50 border-blue-500 text-blue-700'
                          : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      <i className="fa-solid fa-link"></i> Enlace web (Drive, etc.)
                    </button>
                  </div>
                </div>

                {resourceKind === 'file' ? (
                  <div className="space-y-2">
                    <label htmlFor="resource-file" className="block text-xs font-bold text-gray-700">
                      Archivo adjunto
                    </label>
                    {initialItem?.fileUrl && !selectedFile && (
                      <p className="text-xs bg-gray-50 border rounded-md px-3 py-2 text-gray-700 truncate">
                        <i className="fa-solid fa-paperclip text-blue-600 mr-1.5"></i>
                        Actual: <strong>{initialItem.fileName || 'Archivo adjunto'}</strong>
                        {initialItem.fileSize ? ` (${formatFileSize(initialItem.fileSize)})` : ''}
                      </p>
                    )}
                    <input
                      id="resource-file"
                      type="file"
                      accept={RESOURCE_ACCEPT}
                      disabled={uploading}
                      onChange={handleResourceFileChange}
                      className="block w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 border rounded-md p-1.5"
                    />
                    {selectedFile && !fileError && (
                      <p className="text-xs text-green-700 font-medium">
                        Listo para subir: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                      </p>
                    )}
                    {fileError && <p className="text-xs text-red-600 font-medium">{fileError}</p>}
                    <p className="text-[11px] text-gray-400">
                      Formatos permitidos: Word (.doc, .docx), Excel (.xls, .xlsx), PDF (.pdf), JPG y PNG. Máximo 50 MB.
                    </p>
                  </div>
                ) : (
                  <Field
                    id="resource-url"
                    label="Enlace web externo"
                    error={urlError}
                    hint="Comienza con https:// o http://. Ideal para carpetas de Google Drive, archivos pesados o formatos externos."
                    example="https://drive.google.com/drive/folders/..."
                  >
                    {(a11y) => (
                      <input
                        type="url"
                        placeholder="https://drive.google.com/..."
                        {...a11y}
                        value={externalUrl}
                        onChange={(event) => {
                          setExternalUrl(event.target.value);
                          setUrlError('');
                        }}
                        className={inputClass(urlError)}
                      />
                    )}
                  </Field>
                )}
              </div>
            )}

            {type === 'evaluacion' && (
              <>
                <Field
                  id="quiz-duration"
                  label="Tiempo de duración (minutos)"
                  error={durationError}
                  hint={`Entre ${MIN_QUIZ_DURATION_MINUTES} y ${MAX_QUIZ_DURATION_MINUTES} minutos (máximo 2 horas).${
                    !durationError && Number(durationMinutes) >= 60 ? ` Equivale a ${formatQuizDuration(Number(durationMinutes))}.` : ''
                  }`}
                  example="30"
                >
                  {(a11y) => (
                    <input
                      type="number"
                      min={MIN_QUIZ_DURATION_MINUTES}
                      max={MAX_QUIZ_DURATION_MINUTES}
                      step={1}
                      {...a11y}
                      value={durationMinutes}
                      onChange={(event) => {
                        setDurationMinutes(event.target.value);
                        setDurationError('');
                      }}
                      onBlur={() => setDurationError(validateQuizDuration(durationMinutes))}
                      className={inputClass(durationError, 'max-w-[14rem]')}
                    />
                  )}
                </Field>
                <QuizEditorFields
                  questions={questions}
                  onChange={(next) => {
                    setQuestions(next);
                    setQuizError('');
                  }}
                  error={quizError}
                />
              </>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t">
              {!isEditing ? (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => {
                    setType(null);
                    setFileError('');
                    setUrlError('');
                    setDurationError('');
                    setQuizError('');
                    setSelectedFile(null);
                  }}
                  className="inline-flex items-center gap-1.5 border bg-white hover:bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition disabled:opacity-50"
                >
                  <i className="fa-solid fa-arrow-left"></i> Volver
                </button>
              ) : (
                <button type="button" disabled={uploading} onClick={onClose} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 disabled:opacity-50">
                  Cancelar
                </button>
              )}

              <div className="flex flex-wrap gap-2">
                {type === 'evaluacion' && (
                  <button
                    type="button"
                    onClick={handleSaveQuizDraft}
                    className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-xs font-bold"
                  >
                    Guardar borrador
                  </button>
                )}
                <button type="submit" disabled={uploading} className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow flex items-center gap-1.5">
                  {uploading && <i className="fa-solid fa-spinner fa-spin"></i>}
                  <span>
                    {uploading
                      ? 'Subiendo archivo...'
                      : type === 'evaluacion'
                        ? 'Guardar cuestionario'
                        : isEditing
                          ? 'Guardar cambios'
                          : 'Agregar'}
                  </span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
