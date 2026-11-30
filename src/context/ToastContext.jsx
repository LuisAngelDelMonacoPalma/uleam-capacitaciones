/* Avisos breves (toasts) que reemplazan a los alert() del prototipo original. */
import { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast debe usarse dentro de <ToastProvider>');
  return context;
}

const STYLES = {
  success: { box: 'bg-green-50 border-green-300 text-green-900', icon: 'fa-circle-check text-green-600' },
  error: { box: 'bg-red-50 border-red-300 text-red-900', icon: 'fa-circle-exclamation text-uleam-red' },
  info: { box: 'bg-white border-gray-300 text-gray-800', icon: 'fa-circle-info text-gray-500' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => setToasts((prev) => prev.filter((toast) => toast.id !== id)), []);

  const showToast = useCallback(
    (message, type = 'success') => {
      const id = ++counter.current;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm" role="status" aria-live="polite">
        {toasts.map((toast) => {
          const style = STYLES[toast.type] ?? STYLES.info;
          return (
            <div key={toast.id} className={`flex items-start gap-3 border rounded-lg shadow-lg px-4 py-3 text-sm ${style.box}`}>
              <i className={`fa-solid ${style.icon} mt-0.5`}></i>
              <p className="flex-1 font-medium">{toast.message}</p>
              <button type="button" onClick={() => dismiss(toast.id)} className="text-gray-400 hover:text-gray-600" aria-label="Cerrar aviso">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
