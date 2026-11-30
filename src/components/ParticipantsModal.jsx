import { useApp } from '../context/AppContext';
import { calcProgress } from '../utils/progress';
import Modal from './Modal';

// Participantes inscritos en un curso (instructor y administrador)
export default function ParticipantsModal({ course, onClose }) {
  const { enrollments, users } = useApp();
  const courseEnrollments = enrollments.filter((enrollment) => enrollment.courseId === course.id);

  return (
    <Modal onClose={onClose} labelledBy="participants-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-gray-200">
        <div className="flex justify-between items-center border-b pb-3">
          <h3 id="participants-title" className="font-bold text-lg text-gray-800">Participantes Inscritos</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Cerrar">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div className="space-y-2 max-h-80 overflow-y-auto divide-y">
          {courseEnrollments.length === 0 ? (
            <p className="text-center py-4 text-xs text-gray-400">No hay estudiantes inscritos aún.</p>
          ) : (
            courseEnrollments.map((enrollment) => {
              const student = users.find((user) => user.id === enrollment.userId);
              if (!student) return null;
              return (
                <div key={enrollment.userId} className="py-2 flex justify-between items-center text-xs">
                  <div>
                    <p className="font-bold text-gray-800">{student.name}</p>
                    <p className="text-gray-400">{student.email}</p>
                  </div>
                  <span className="bg-gray-100 px-2 py-0.5 rounded font-bold">{calcProgress(course, enrollment)}%</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
