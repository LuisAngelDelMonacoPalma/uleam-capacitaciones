import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import ParticipantsModal from '../../components/ParticipantsModal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { courseCover } from '../../utils/cover';
import { downloadCertificatePdf } from '../../utils/certificate';
import { calcProgress } from '../../utils/progress';
import { DEFAULT_QUIZ_DURATION_MINUTES, formatQuizDuration, getBestQuizResult } from '../../utils/quiz';
import { homePathFor } from '../../utils/routes';
import { formatFileSize, getResourceMeta } from '../../validation/files';
import QuizModal from './QuizModal';

const ITEM_ICON = { leccion: 'fa-video', recurso: 'fa-file-arrow-down', evaluacion: 'fa-list-check' };

function ResourceViewer({ item }) {
  const meta = getResourceMeta(item);

  if (meta.isLink && item.externalUrl) {
    return (
      <>
        <i className="fa-solid fa-link text-5xl text-blue-400 mb-3"></i>
        <h3 className="text-lg font-bold">{item.title}</h3>
        <p className="text-xs text-gray-300 mt-1 mb-4 max-w-md mx-auto break-all">{item.externalUrl}</p>
        <a
          href={item.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-uleam-red hover:bg-uleam-redHover text-white text-xs px-5 py-2.5 rounded-lg font-bold shadow"
        >
          <i className="fa-solid fa-arrow-up-right-from-square"></i> Abrir enlace externo
        </a>
      </>
    );
  }

  if (item.fileUrl) {
    return (
      <>
        {meta.isImage ? (
          <img
            src={item.fileUrl}
            alt={item.title}
            className="max-h-48 mx-auto rounded-lg border border-gray-700 object-contain mb-3 bg-gray-900"
          />
        ) : (
          <i className={`fa-solid ${meta.icon} text-5xl text-blue-400 mb-3`}></i>
        )}
        <h3 className="text-lg font-bold">{item.title}</h3>
        <p className="text-xs text-gray-400 mt-1 mb-4">
          {meta.label}: {item.fileName || 'Archivo adjunto'}
          {item.fileSize ? ` · ${formatFileSize(item.fileSize)}` : ''}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          {(meta.isPdf || meta.isImage) && (
            <a
              href={item.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-gray-700 hover:bg-gray-600 text-white text-xs px-4 py-2 rounded font-bold shadow"
            >
              <i className="fa-solid fa-eye"></i> {meta.isPdf ? 'Ver PDF' : 'Ver imagen'}
            </a>
          )}
          <a
            href={item.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={item.fileName || true}
            className="inline-flex items-center gap-1.5 bg-uleam-red hover:bg-uleam-redHover text-white text-xs px-4 py-2 rounded font-bold shadow"
          >
            <i className="fa-solid fa-download"></i> Descargar archivo
          </a>
        </div>
      </>
    );
  }

  return (
    <>
      <i className="fa-solid fa-file-arrow-down text-6xl text-blue-500 mb-4"></i>
      <h3 className="text-lg font-bold">{item.title}</h3>
      <p className="text-xs text-gray-400 mt-1">Este recurso aún no tiene un archivo o enlace adjunto.</p>
    </>
  );
}

// Cada curso abre con su propio estado (módulos desplegados y primera lección activa)
export default function ClassroomPage() {
  const { courseId } = useParams();
  return <Classroom key={courseId} courseId={courseId} />;
}

function Classroom({ courseId }) {
  const { currentUser, getCourse, getEnrollment, completeItem, recordQuizScore } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const course = getCourse(courseId);
  const isStudent = currentUser.role === 'estudiante';
  const canManage = currentUser.role === 'admin' || (currentUser.role === 'instructor' && course?.instructorId === currentUser.id);
  const enrollment = isStudent ? getEnrollment(currentUser.id, courseId) : null;

  const firstItem = course?.modules.find((module) => module.items.length > 0)?.items[0] ?? null;
  const [activeItemId, setActiveItemId] = useState(firstItem?.id ?? null);
  const [collapsed, setCollapsed] = useState({}); // { [moduleId]: true } = módulo recogido
  const [showParticipants, setShowParticipants] = useState(false);
  const [showQuiz, setShowQuiz] = useState(false);

  // Sin curso, o estudiante no inscrito: vuelve a su pantalla de inicio
  if (!course || (isStudent && !enrollment)) return <Navigate to={homePathFor(currentUser.role)} replace />;

  const done = enrollment?.completedLessons ?? [];
  const progress = calcProgress(course, enrollment);
  const activeItem = course.modules.flatMap((module) => module.items).find((item) => item.id === activeItemId) ?? null;
  const activeDone = activeItem ? done.includes(activeItem.id) : false;
  const activeBestQuiz =
    activeItem?.type === 'evaluacion'
      ? getBestQuizResult(enrollment?.scores, activeItem.id, activeItem.questions?.length ?? 0)
      : null;

  const toggleModule = (moduleId) => setCollapsed((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));

  const handleCompleteItem = async () => {
    if (!activeItem || activeItem.type === 'evaluacion') return;
    try {
      await completeItem(course.id, activeItem.id);
    } catch (error) {
      showToast(error?.message || 'No se pudo guardar tu avance.', 'error');
    }
  };

  const handleQuizFinish = async (gradedResult) => {
    if (!isStudent || !activeItem) return;
    try {
      await recordQuizScore(course.id, activeItem.id, gradedResult);
      if (gradedResult.passed) {
        await completeItem(course.id, activeItem.id);
        showToast(`¡Aprobaste el cuestionario con ${gradedResult.percentage}%!`);
      } else {
        showToast(`Obtuviste ${gradedResult.percentage}%. Necesitas al menos 70% para aprobar y completarlo.`, 'info');
      }
    } catch (error) {
      showToast(error?.message || 'No se pudo registrar la calificación.', 'error');
    }
  };

  const handleDownloadCertificate = () => {
    if (course.status === 'EN_EDICION') {
      showToast('No puedes descargar el certificado mientras el curso se encuentre en edición.', 'error');
      return;
    }
    try {
      downloadCertificatePdf({ course, student: currentUser });
      showToast('Certificado PDF generado y descargado correctamente.');
    } catch (error) {
      showToast(error?.message || 'No se pudo generar el certificado PDF.', 'error');
    }
  };

  const isQuizItem = activeItem?.type === 'evaluacion';
  const completeButtonDisabled = !isStudent || !activeItem || activeDone || isQuizItem;

  return (
    <section className="space-y-6">
      <div>
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(homePathFor(currentUser.role)))}
          className="inline-flex items-center gap-1.5 border bg-white hover:bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition"
        >
          <i className="fa-solid fa-arrow-left"></i> Volver
        </button>
      </div>

      {/* Encabezado del curso */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row gap-6">
        <div className="w-full md:w-1/3 bg-gray-100 rounded-lg overflow-hidden border relative h-48 flex items-center justify-center">
          <img src={courseCover(course)} alt={`Portada del curso ${course.title}`} className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 space-y-3">
          <div className="flex justify-between items-start gap-3">
            <h2 className="text-2xl font-bold text-uleam-red">{course.title}</h2>
            {canManage && (
              <div className="flex gap-2 shrink-0">
                <button type="button" onClick={() => setShowParticipants(true)} className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold border">
                  <i className="fa-solid fa-users mr-1"></i> Ver participantes
                </button>
                <button type="button" onClick={() => navigate(`/editor/${course.id}`)} className="bg-uleam-red text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow">
                  <i className="fa-solid fa-pen"></i> Editar
                </button>
              </div>
            )}
          </div>
          <p className="text-sm text-gray-600">{course.description}</p>
          <div className="flex flex-wrap gap-4 text-xs font-medium text-gray-500 pt-2 border-t">
            <div><strong className="text-gray-700">Categoría:</strong> {course.category}</div>
            <div><strong className="text-gray-700">Docente:</strong> {course.instructorName || 'Docente'}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contenido activo */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-black rounded-xl overflow-hidden shadow border border-gray-800 min-h-[20rem] sm:min-h-[24rem] flex flex-col justify-center items-center relative">
            {!activeItem && (
              <div className="text-center p-6 text-white w-full">
                <i className="fa-solid fa-circle-play text-6xl text-uleam-red mb-4 animate-pulse"></i>
                <h3 className="text-lg font-bold">Selecciona una lección</h3>
                <p className="text-xs text-gray-400 mt-1">El contenido del curso se mostrará en esta área</p>
              </div>
            )}

            {activeItem?.type === 'leccion' && (
              activeItem.videoUrl ? (
                <video
                  key={activeItem.id}
                  controls
                  className="w-full h-full max-h-[28rem] bg-black"
                >
                  <source src={activeItem.videoUrl} type={activeItem.mimeType || 'video/mp4'} />
                  Tu navegador no soporta la reproducción de video.
                </video>
              ) : (
                <div className="text-center p-6 text-white w-full">
                  <i className="fa-solid fa-video-slash text-5xl text-uleam-red mb-4"></i>
                  <h3 className="text-lg font-bold">{activeItem.title}</h3>
                  <p className="text-xs text-gray-400 mt-1">Esta lección aún no tiene un video cargado.</p>
                </div>
              )
            )}

            {activeItem?.type === 'recurso' && (
              <div className="text-center p-6 text-white w-full">
                <ResourceViewer item={activeItem} />
              </div>
            )}

            {activeItem?.type === 'evaluacion' && (
              <div className="text-center p-6 text-white w-full space-y-3">
                <i className="fa-solid fa-clipboard-question text-6xl text-uleam-green"></i>
                <h3 className="text-lg font-bold">{activeItem.title}</h3>
                <p className="text-xs text-gray-300">
                  Cuestionario de {activeItem.questions?.length ?? 0} preguntas · Tiempo límite:{' '}
                  {formatQuizDuration(activeItem.durationMinutes ?? DEFAULT_QUIZ_DURATION_MINUTES)} · Se aprueba con 70% · Intentos ilimitados
                </p>
                {activeBestQuiz && (
                  <p className="text-xs bg-gray-900 border border-gray-700 inline-block px-3 py-1.5 rounded-lg">
                    <span className="text-gray-300">Calificación más alta: </span>
                    <strong className={activeBestQuiz.passed ? 'text-green-400' : 'text-amber-400'}>
                      {activeBestQuiz.score}/{activeBestQuiz.total} ({activeBestQuiz.percentage}%)
                    </strong>
                    {activeBestQuiz.passed ? ' · Aprobado' : ' · Pendiente de aprobar'}
                  </p>
                )}
                <div>
                  <button
                    type="button"
                    disabled={Boolean(activeItem.isDraft)}
                    onClick={() => setShowQuiz(true)}
                    className="bg-uleam-green hover:bg-uleam-greenHover disabled:opacity-50 text-white text-xs px-5 py-2.5 rounded-lg font-bold shadow"
                  >
                    <i className="fa-solid fa-pen-to-square mr-1"></i>{' '}
                    {activeItem.isDraft
                      ? 'Cuestionario en borrador'
                      : activeBestQuiz
                        ? 'Intentar evaluación de nuevo'
                        : 'Realizar evaluación'}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white p-4 rounded-xl shadow-sm border flex justify-between items-center gap-3">
            <span className="font-bold text-sm text-gray-800">{activeItem?.title ?? 'Lección activa'}</span>
            <button
              type="button"
              disabled={completeButtonDisabled}
              onClick={handleCompleteItem}
              title={
                !isStudent
                  ? 'Solo disponible para estudiantes inscritos'
                  : isQuizItem
                    ? 'Se marca como completado automáticamente al aprobar con 70% o más'
                    : undefined
              }
              className="bg-uleam-green hover:bg-uleam-greenHover disabled:opacity-50 disabled:cursor-not-allowed text-white px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-2 shrink-0"
            >
              <i className="fa-solid fa-check"></i>{' '}
              {activeDone
                ? 'Completada'
                : isQuizItem
                  ? 'Se completa al aprobar (70%)'
                  : 'Marcar como completada'}
            </button>
          </div>
        </div>

        {/* Módulos y avance */}
        <div className="space-y-4">
          <h3 className="text-md font-bold text-gray-800 flex items-center justify-between">
            <span>Contenido del curso</span>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded border" aria-label={`Avance ${progress}%`}>{progress}%</span>
          </h3>

          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
            {course.modules.length === 0 && <p className="text-xs text-gray-400 italic">Este curso aún no tiene módulos.</p>}
            {course.modules.map((module) => {
              const isCollapsed = Boolean(collapsed[module.id]);
              return (
                <div key={module.id} className="border rounded-lg overflow-hidden bg-white shadow-sm">
                  <button
                    type="button"
                    onClick={() => toggleModule(module.id)}
                    aria-expanded={!isCollapsed}
                    className="w-full bg-gray-100 hover:bg-gray-200 p-3 font-bold text-xs text-gray-800 flex justify-between items-center text-left select-none"
                  >
                    <span>{module.title}</span>
                    <i className={`fa-solid fa-chevron-down text-gray-400 transition-transform ${isCollapsed ? '' : 'rotate-180'}`}></i>
                  </button>
                  {!isCollapsed && (
                    <div className="divide-y">
                      {module.items.length === 0 && <p className="p-2 text-[11px] text-gray-400 italic">Módulo sin elementos</p>}
                      {module.items.map((item) => {
                        const itemBest =
                          item.type === 'evaluacion'
                            ? getBestQuizResult(enrollment?.scores, item.id, item.questions?.length ?? 0)
                            : null;
                        return (
                          <button
                            type="button"
                            key={item.id}
                            onClick={() => setActiveItemId(item.id)}
                            className={`w-full p-2.5 text-xs font-medium flex items-center justify-between hover:bg-gray-50 border-t text-left gap-2 ${activeItemId === item.id ? 'bg-red-50 text-uleam-red font-bold' : 'text-gray-700'}`}
                          >
                            <span className="flex items-center space-x-2 min-w-0">
                              <i className={`fa-solid ${ITEM_ICON[item.type] ?? 'fa-video'} opacity-70 shrink-0`}></i>
                              <span className="truncate">{item.title}</span>
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              {itemBest && (
                                <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                  {itemBest.percentage}%
                                </span>
                              )}
                              {done.includes(item.id) ? (
                                <i className="fa-solid fa-circle-check text-green-600"></i>
                              ) : (
                                <i className="fa-regular fa-circle text-gray-300"></i>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {isStudent && progress === 100 && (
            course.status === 'EN_EDICION' ? (
              <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl text-center space-y-2">
                <i className="fa-solid fa-pen-to-square text-3xl text-blue-600"></i>
                <h4 className="font-bold text-sm text-blue-900">Curso en edición</h4>
                <p className="text-xs text-blue-700">
                  Has completado el contenido actual, pero el certificado no se puede generar ni descargar mientras el curso se encuentre en edición.
                </p>
              </div>
            ) : (
              <div className="bg-green-50 border border-green-200 p-4 rounded-xl text-center space-y-2">
                <i className="fa-solid fa-award text-3xl text-green-600"></i>
                <h4 className="font-bold text-sm text-green-900">¡Felicitaciones! Has completado este curso.</h4>
                <button
                  type="button"
                  onClick={handleDownloadCertificate}
                  className="bg-uleam-red hover:bg-uleam-redHover text-white font-bold px-4 py-2 rounded-lg text-xs w-full shadow transition"
                >
                  <i className="fa-solid fa-file-pdf mr-1"></i> Descargar certificado
                </button>
              </div>
            )
          )}
        </div>
      </div>

      {showParticipants && <ParticipantsModal course={course} onClose={() => setShowParticipants(false)} />}
      {showQuiz && activeItem?.type === 'evaluacion' && (
        <QuizModal
          key={activeItem.id}
          item={activeItem}
          bestResult={activeBestQuiz}
          onFinish={handleQuizFinish}
          onClose={() => setShowQuiz(false)}
        />
      )}
    </section>
  );
}
