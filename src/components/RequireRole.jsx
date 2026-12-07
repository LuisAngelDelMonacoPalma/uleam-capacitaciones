import { Navigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { homePathFor } from '../utils/routes';

// Protege una ruta: espera la restauración de sesión; sin sesión va al login; con otro rol, a su inicio.
export default function RequireRole({ roles, children }) {
  const { currentUser, authLoading, passwordRecoveryMode } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-gray-500 gap-3">
        <i className="fa-solid fa-spinner fa-spin text-3xl text-uleam-red"></i>
        <p className="text-sm font-medium">Cargando sesión...</p>
      </div>
    );
  }

  if (passwordRecoveryMode || !currentUser) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(currentUser.role)) return <Navigate to={homePathFor(currentUser.role)} replace />;
  return children;
}
