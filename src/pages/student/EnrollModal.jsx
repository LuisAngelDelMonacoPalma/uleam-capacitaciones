import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../../components/Modal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { courseCover } from '../../utils/cover';

// Detalle de un curso del catálogo y botón para inscribirse
export default function EnrollModal({ course, onClose }) {
  const { currentUser, getEnrollment, enroll } = useApp();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [enrolling, setEnrolling] = useState(false);
  const isEnrolled = Boolean(getEnrollment(currentUser.id, course.id));
  const isStaff = currentUser.role === 'instructor' || currentUser.role === 'admin';

  const handlePrimary = async () => {
    if (isStaff) {
      // Instructors/admins can only view details
      onClose();
      navigate(`/course/${course.id}`);
      return;
    }
    if (isEnrolled) {
      onClose();
      navigate(`/course/${course.id}`);
      return;
    }

    setEnrolling(true);
    try {
      await enroll(course.id);
      onClose();
      navigate(`/course/${course.id}`);
    } catch (error) {
      showToast(error?.message || 'No se pudo completar la inscripción.', 'error');
    } finally {
      setEnrolling(false);
    }
  };

  return (
    <Modal onClose={enrolling ? undefined : onClose} labelledBy="enroll-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-200 space-y-4 p-6">
        <div className="flex justify-between items-start border-b pb-3">
          <h3 id="enroll-title" className="text-xl font-bold text-uleam-red">{course.title}</h3>
          <button type="button" disabled={enrolling} onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg disabled:opacity-50" aria-label="Cerrar">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        <img src={courseCover(course)} alt={`Portada del curso ${course.title}`} className="w-full h-40 object-cover rounded-lg border" />
        <div className="space-y-2 text-sm text-gray-600">
          <p><strong>Descripción:</strong> {course.description}</p>
          <p><strong>Categoría:</strong> {course.category}</p>
          <p><strong>Número de módulos:</strong> {course.modules.length}</p>
          <p><strong>Docente:</strong> {course.instructorName || 'Docente ULEAM'}</p>
        </div>
        <div className="pt-4 border-t flex justify-end gap-2">
          <button type="button" disabled={enrolling} onClick={onClose} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 disabled:opacity-50">Cancelar</button>
          <button type="button" disabled={enrolling} onClick={handlePrimary} className="px-5 py-2 bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow">
            {enrolling ? 'Inscribiendo...' : isStaff ? 'Ver curso' : isEnrolled ? 'Ir al Curso' : 'Inscribirme'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
