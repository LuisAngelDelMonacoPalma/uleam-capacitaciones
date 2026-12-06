import { useEffect } from 'react';
import { createPortal } from 'react-dom';

/* Contenedor de ventanas emergentes: fondo oscuro, cierre con Esc y al hacer clic fuera.
   variant "center": ventana centrada. variant "drawer": panel lateral derecho (notificaciones). */
export default function Modal({ onClose, children, variant = 'center', labelledBy }) {
  useEffect(() => {
    if (!onClose) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const layout = variant === 'drawer' ? 'justify-end' : 'items-center justify-center p-4';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      className={`fixed inset-0 !m-0 modal-backdrop z-50 flex ${layout}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      {children}
    </div>,
    document.body,
  );
}
