import { Navigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { homePathFor } from '../utils/routes';

// Protege una ruta: sin sesión va al login; con otro rol, a la pantalla de inicio de su propio rol.
export default function RequireRole({ roles, children }) {
  const { currentUser } = useApp();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(currentUser.role)) return <Navigate to={homePathFor(currentUser.role)} replace />;
  return children;
}
