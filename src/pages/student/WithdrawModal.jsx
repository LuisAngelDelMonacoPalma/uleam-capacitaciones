import { useState } from 'react';
import Modal from '../../components/Modal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';

export default function WithdrawModal({ courseId, courseTitle, onClose, onSuccess }) {
  const { currentUser, addNotification } = useApp();
  const { showToast } = useToast();
  const [withdrawing, setWithdrawing] = useState(false);

  const handleWithdraw = async () => {
    setWithdrawing(true);
    try {
      const { supabase } = await import('../../services/supabase');
      const { error } = await supabase.from('enrollments').delete().eq('user_id', currentUser.id).eq('course_id', courseId);
      if (error) throw error;

      onClose();
      showToast(`Te has retirado de "${courseTitle}".`);
      await addNotification(`Te has retirado del curso "${courseTitle}".`, currentUser.id);
      onSuccess?.();
    } catch (error) {
      showToast(error?.message || 'No se pudo retirar del curso.', 'error');
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <Modal onClose={withdrawing ? undefined : onClose} labelledBy="withdraw-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-200 space-y-4 p-6">
        <div className="flex justify-between items-start border-b pb-3">
          <h3 id="withdraw-title" className="text-xl font-bold text-uleam-red flex items-center gap-2">
            <i className="fa-solid fa-door-open"></i> Retirarse del curso
          </h3>
          <button type="button" disabled={withdrawing} onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg disabled:opacity-50" aria-label="Cerrar">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        <div className="space-y-2 text-sm text-gray-600">
          <p><strong>Curso:</strong> {courseTitle}</p>
          <p className="leading-relaxed">Al retirarte perderás todo tu progreso, lecciones completadas y puntajes en este curso. Esta acción no se puede deshacer.</p>
        </div>
        <div className="pt-4 border-t flex justify-end gap-2">
          <button type="button" disabled={withdrawing} onClick={onClose} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600 disabled:opacity-50">Cancelar</button>
          <button type="button" disabled={withdrawing} onClick={handleWithdraw} className="px-5 py-2 bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 text-white rounded-lg text-xs font-bold shadow">
            {withdrawing ? 'Retirando...' : 'Retirarse'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
