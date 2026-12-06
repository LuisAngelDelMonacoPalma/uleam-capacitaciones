import { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import Modal from './Modal';

export default function NotificationsPanel({ onClose }) {
  const { notifications, clearNotifications, refreshNotifications } = useApp();
  const { showToast } = useToast();

  useEffect(() => {
    refreshNotifications().catch((error) => {
      console.warn('No se pudieron actualizar las notificaciones:', error?.message || error);
    });
  }, [refreshNotifications]);

  const handleClear = async () => {
    try {
      await clearNotifications();
    } catch (error) {
      showToast(error?.message || 'No se pudieron limpiar las notificaciones.', 'error');
    }
  };

  return (
    <Modal onClose={onClose} variant="drawer" labelledBy="notifications-title">
      <div className="bg-white w-full max-w-sm h-full shadow-2xl p-6 flex flex-col justify-between animate-slide-left">
        <div>
          <div className="flex justify-between items-center border-b pb-3 mb-4">
            <h3 id="notifications-title" className="font-bold text-lg text-uleam-red flex items-center gap-2">
              <i className="fa-regular fa-bell"></i> Notificaciones
            </h3>
            <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg" aria-label="Cerrar notificaciones">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div className="space-y-2 overflow-y-auto max-h-[75vh]">
            {notifications.length === 0 ? (
              <p className="text-center py-6 text-xs text-gray-400">Sin notificaciones.</p>
            ) : (
              notifications.map((notification) => (
                <div key={notification.id} className="p-3 border-b text-xs space-y-1 bg-gray-50 rounded">
                  <p className="text-gray-800 font-medium">{notification.text}</p>
                  <span className="text-[10px] text-gray-400 block">{notification.date}</span>
                </div>
              ))
            )}
          </div>
        </div>
        <button type="button" onClick={handleClear} className="w-full text-center text-xs text-gray-500 hover:underline pt-4 border-t">
          Limpiar notificaciones
        </button>
      </div>
    </Modal>
  );
}
