import Modal from './Modal';

export default function LogoutModal({ onCancel, onConfirm }) {
  return (
    <Modal onClose={onCancel} labelledBy="logout-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 text-center space-y-4 border">
        <div className="w-12 h-12 bg-red-100 text-uleam-red rounded-full flex items-center justify-center mx-auto text-xl">
          <i className="fa-solid fa-triangle-exclamation"></i>
        </div>
        <h3 id="logout-title" className="text-lg font-bold text-gray-800">¿Continuar?</h3>
        <p className="text-sm text-gray-600">Se cerrará tu sesión en la plataforma.</p>
        <div className="flex justify-center gap-3 pt-2">
          <button type="button" onClick={onCancel} className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-bold rounded-lg transition">
            Cancelar
          </button>
          <button type="button" onClick={onConfirm} className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white text-xs font-bold rounded-lg transition shadow">
            Cerrar sesión
          </button>
        </div>
      </div>
    </Modal>
  );
}
