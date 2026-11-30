import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import logo from '../assets/logo-uleam.png';
import { useApp } from '../context/AppContext';
import { homePathFor } from '../utils/routes';
import Avatar from './Avatar';
import LogoutModal from './LogoutModal';
import NotificationsPanel from './NotificationsPanel';
import ProfileModal from './ProfileModal';

const ROLES = [
  { value: 'estudiante', label: 'Estudiante' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'admin', label: 'Administrador' },
];

const navLinkClass = ({ isActive }) => `hover:text-uleam-red ${isActive ? 'text-uleam-red font-bold' : ''}`;

export default function Header() {
  const { currentUser, notifications, loginAsRole, logout } = useApp();
  const navigate = useNavigate();
  const [panel, setPanel] = useState(null); // 'notifications' | 'profile' | 'logout' | null

  if (!currentUser) return null;

  const switchRole = (role) => {
    const user = loginAsRole(role);
    if (user) navigate(homePathFor(role));
  };

  const confirmLogout = () => {
    setPanel(null);
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="bg-white border-b-2 border-uleam-red shadow-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo */}
          <Link to={homePathFor(currentUser.role)} className="flex items-center space-x-3 shrink-0">
            <img src={logo} alt="Logo ULEAM" className="w-11 h-11 object-contain" />
            <div className="hidden sm:block">
              <h1 className="text-lg font-bold text-uleam-red leading-tight">Uleam</h1>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Capacitaciones</p>
            </div>
          </Link>

          {/* Simulador de rol (función de demostración) */}
          <div className="hidden md:flex items-center space-x-2 bg-gray-100 p-1.5 rounded-lg border border-gray-200">
            <span className="text-xs font-semibold text-gray-500 px-1">Simular Rol:</span>
            {ROLES.map((role) => (
              <button
                key={role.value}
                type="button"
                onClick={() => switchRole(role.value)}
                className={
                  role.value === currentUser.role
                    ? 'px-2.5 py-1 text-xs font-bold rounded transition bg-uleam-red text-white shadow-sm'
                    : 'px-2.5 py-1 text-xs font-medium rounded transition text-gray-600 hover:bg-gray-200'
                }
              >
                {role.label}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4 min-w-0">
            <nav className="flex items-center space-x-2 sm:space-x-3 text-xs sm:text-sm font-medium">
              {currentUser.role === 'estudiante' && (
                <>
                  <NavLink to="/student/mis-cursos" className={navLinkClass}>Mis Cursos</NavLink>
                  <NavLink to="/student/catalogo" className={navLinkClass}>Catálogo</NavLink>
                </>
              )}
              {currentUser.role === 'instructor' && (
                <NavLink to="/instructor" className={navLinkClass}>Mis Cursos</NavLink>
              )}
              {currentUser.role === 'admin' && (
                <NavLink to="/admin" className={navLinkClass}>Panel Admin</NavLink>
              )}
            </nav>

            <button
              type="button"
              onClick={() => setPanel('notifications')}
              className="relative p-2 text-gray-600 hover:text-uleam-red transition rounded-full hover:bg-gray-100"
              aria-label="Notificaciones"
            >
              <i className="fa-regular fa-bell text-lg"></i>
              {notifications.length > 0 && <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-uleam-red rounded-full"></span>}
            </button>

            <button
              type="button"
              onClick={() => setPanel('profile')}
              className="flex items-center space-x-2 p-1 rounded-full hover:bg-gray-100 border border-gray-200"
              aria-label="Abrir mi perfil"
            >
              <Avatar name={currentUser.name} />
              <span className="text-xs font-bold text-gray-700 hidden sm:inline-block pr-2">{currentUser.name}</span>
            </button>

            <button type="button" onClick={() => setPanel('logout')} className="text-xs text-uleam-red hover:underline font-semibold flex items-center gap-1">
              <i className="fa-solid fa-right-from-bracket"></i>
              <span className="hidden sm:inline">Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>

      {panel === 'notifications' && <NotificationsPanel onClose={() => setPanel(null)} />}
      {panel === 'profile' && <ProfileModal userId={currentUser.id} onClose={() => setPanel(null)} />}
      {panel === 'logout' && <LogoutModal onCancel={() => setPanel(null)} onConfirm={confirmLogout} />}
    </>
  );
}
