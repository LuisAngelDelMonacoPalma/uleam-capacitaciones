import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Footer from './components/Footer';
import Header from './components/Header';
import RequireRole from './components/RequireRole';
import { AppProvider } from './context/AppContext';
import { ToastProvider } from './context/ToastContext';
import AdminDashboard from './pages/admin/AdminDashboard';
import InstructorDashboard from './pages/instructor/InstructorDashboard';
import ClassroomPage from './pages/shared/ClassroomPage';
import CourseEditorPage from './pages/shared/CourseEditorPage';
import LoginPage from './pages/shared/LoginPage';
import StudentDashboard from './pages/student/StudentDashboard';

const ALL_ROLES = ['estudiante', 'instructor', 'admin'];
const STAFF = ['instructor', 'admin'];

function Shell() {
  return (
    <div className="bg-gray-100 font-sans text-gray-800 antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route path="/student" element={<Navigate to="/student/mis-cursos" replace />} />
          <Route path="/student/mis-cursos" element={<RequireRole roles={['estudiante']}><StudentDashboard tab="mis-cursos" /></RequireRole>} />
          <Route path="/student/catalogo" element={<RequireRole roles={['estudiante']}><StudentDashboard tab="catalogo" /></RequireRole>} />
          <Route path="/catalogo" element={<RequireRole roles={ALL_ROLES}><StudentDashboard tab="catalogo" /></RequireRole>} />

          <Route path="/instructor" element={<RequireRole roles={['instructor']}><InstructorDashboard /></RequireRole>} />
          <Route path="/admin" element={<RequireRole roles={['admin']}><AdminDashboard /></RequireRole>} />

          <Route path="/course/:courseId" element={<RequireRole roles={ALL_ROLES}><ClassroomPage /></RequireRole>} />
          <Route path="/editor" element={<RequireRole roles={STAFF}><CourseEditorPage /></RequireRole>} />
          <Route path="/editor/:courseId" element={<RequireRole roles={STAFF}><CourseEditorPage /></RequireRole>} />

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

// HashRouter: las rutas viven después de "#/", así el sitio funciona en cualquier hosting estático
// sin configurar redirecciones (GitLab Pages, Netlify, GitHub Pages, etc.).
export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <ToastProvider>
          <Shell />
        </ToastProvider>
      </AppProvider>
    </HashRouter>
  );
}
