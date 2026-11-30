import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo-uleam.png';
import Field, { inputClass } from '../../components/Field';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { homePathFor } from '../../utils/routes';
import { DEMO_RECOVERY_CODE, loginSchema, newPasswordSchema, recoveryCodeSchema } from '../../validation/schemas';

// Campo de contraseña con botón para mostrar u ocultar lo escrito
function PasswordField({ id, label, error, hint, value, onChange, onBlur, autoComplete }) {
  const [visible, setVisible] = useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      {(a11y) => (
        <div className="relative">
          <input
            type={visible ? 'text' : 'password'}
            placeholder="••••••••"
            autoComplete={autoComplete}
            {...a11y}
            value={value}
            onChange={onChange}
            onBlur={onBlur}
            className={inputClass(error, 'pr-10')}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
            aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          >
            <i className={`fa-regular ${visible ? 'fa-eye-slash' : 'fa-eye'}`}></i>
          </button>
        </div>
      )}
    </Field>
  );
}

function LoginCard({ onRecover }) {
  const { login, loginAsRole } = useApp();
  const navigate = useNavigate();
  const form = useForm({ email: '', password: '' }, loginSchema);
  const [notFound, setNotFound] = useState(false);

  const handleSubmit = (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    if (Object.keys(errors).length > 0) return;
    const user = login(form.getCleanValues().email);
    if (!user) {
      setNotFound(true);
      return;
    }
    navigate(homePathFor(user.role));
  };

  const quickLogin = (role) => {
    const user = loginAsRole(role);
    if (user) navigate(homePathFor(role));
  };

  return (
    <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 w-full max-w-md">
      <div className="text-center mb-6">
        <img src={logo} alt="Logo ULEAM" className="mx-auto w-24 h-24 object-contain mb-3" />
        <h2 className="text-xl font-bold text-uleam-red uppercase tracking-wide">ULEAM Capacitaciones</h2>
        <p className="text-xs text-gray-500 mt-1">Ingresa tus credenciales institucionales</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field id="login-email" label="Correo institucional" error={form.errors.email || (notFound ? 'Usuario no encontrado. Utilice una de las opciones rápidas de prueba.' : '')} hint={loginSchema.email.hint} example={loginSchema.email.example}>
          {(a11y) => (
            <input
              type="email"
              placeholder="ejemplo@uleam.edu.ec"
              autoComplete="username"
              {...a11y}
              value={form.values.email}
              onChange={(event) => {
                setNotFound(false);
                form.setValue('email', event.target.value);
              }}
              onBlur={() => form.onBlur('email')}
              className={inputClass(form.errors.email || notFound)}
            />
          )}
        </Field>

        <PasswordField
          id="login-password"
          label="Contraseña"
          autoComplete="current-password"
          error={form.errors.password}
          value={form.values.password}
          onChange={(event) => form.setValue('password', event.target.value)}
          onBlur={() => form.onBlur('password')}
        />

        <button type="submit" className="w-full bg-uleam-red hover:bg-uleam-redHover text-white font-bold py-2.5 rounded-md shadow transition duration-150 text-sm">
          Ingresar
        </button>
        <div className="text-center mt-3">
          <button type="button" onClick={onRecover} className="text-xs text-uleam-red hover:underline font-medium">
            ¿Olvidaste tu contraseña?
          </button>
        </div>
      </form>

      {/* Accesos rápidos para la demostración del prototipo */}
      <div className="mt-6 pt-4 border-t border-gray-200">
        <p className="text-[11px] text-gray-400 font-semibold mb-2 text-center uppercase tracking-wider">Acceso Rápido de Prueba (Demo)</p>
        <div className="grid grid-cols-3 gap-2">
          {[
            ['estudiante', 'Estudiante'],
            ['instructor', 'Instructor'],
            ['admin', 'Admin'],
          ].map(([role, label]) => (
            <button key={role} type="button" onClick={() => quickLogin(role)} className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs py-1.5 px-2 rounded font-medium border text-center">
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function RecoveryCodeCard({ onValidated, onBack }) {
  const { showToast } = useToast();
  const form = useForm({ code: '' }, recoveryCodeSchema);

  const handleSubmit = (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    if (Object.keys(errors).length === 0) onValidated();
  };

  return (
    <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 w-full max-w-md">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-uleam-red">Recuperar contraseña</h2>
        <p className="text-xs text-gray-600 mt-2 px-2">
          Le hemos enviado un código de recuperación a su correo institucional, si no le llegó, haga clic en reenviar.
        </p>
      </div>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <button
          type="button"
          onClick={() => showToast(`Código reenviado al correo institucional (demostración): ${DEMO_RECOVERY_CODE}`, 'info')}
          className="w-full bg-gray-600 hover:bg-gray-700 text-white font-bold py-2 rounded text-xs transition"
        >
          <i className="fa-solid fa-arrows-rotate mr-1"></i> Reenviar código
        </button>
        <Field id="recovery-code" label="Código de recuperación" error={form.errors.code} hint={recoveryCodeSchema.code.hint} example={recoveryCodeSchema.code.example}>
          {(a11y) => (
            <input
              type="text"
              inputMode="numeric"
              placeholder="Ej: 123456"
              autoComplete="one-time-code"
              {...a11y}
              value={form.values.code}
              onChange={(event) => form.setValue('code', event.target.value)}
              onBlur={() => form.onBlur('code')}
              className={inputClass(form.errors.code, 'text-center text-lg font-mono tracking-widest')}
            />
          )}
        </Field>
        <button type="submit" className="w-full bg-uleam-red hover:bg-uleam-redHover text-white font-bold py-2.5 rounded-md text-sm transition">
          Validar
        </button>
        <div className="text-center">
          <button type="button" onClick={onBack} className="text-xs text-uleam-red hover:underline">
            Volver a inicio de sesión
          </button>
        </div>
      </form>
    </div>
  );
}

function NewPasswordCard({ onDone, onBack }) {
  const { showToast } = useToast();
  const form = useForm({ password: '', confirm: '' }, newPasswordSchema);

  const handleSubmit = (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    if (Object.keys(errors).length > 0) return;
    // La plataforma aún no guarda contraseñas (no hay base de datos): el cambio es una demostración.
    showToast('Contraseña actualizada correctamente. Inicie sesión.');
    onDone();
  };

  return (
    <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 w-full max-w-md">
      <div className="text-center mb-6">
        <h2 className="text-xl font-bold text-uleam-red">Recuperar contraseña</h2>
        <p className="text-xs text-gray-500 mt-1">Establezca su nueva clave de acceso</p>
      </div>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <PasswordField
          id="new-pass"
          label="Nueva contraseña"
          autoComplete="new-password"
          error={form.errors.password}
          hint={newPasswordSchema.password.hint}
          value={form.values.password}
          onChange={(event) => form.setValue('password', event.target.value)}
          onBlur={() => form.onBlur('password')}
        />
        <PasswordField
          id="confirm-pass"
          label="Confirmar contraseña"
          autoComplete="new-password"
          error={form.errors.confirm}
          value={form.values.confirm}
          onChange={(event) => form.setValue('confirm', event.target.value)}
          onBlur={() => form.onBlur('confirm')}
        />
        <button type="submit" className="w-full bg-uleam-red hover:bg-uleam-redHover text-white font-bold py-2.5 rounded-md text-sm transition">
          Cambiar contraseña
        </button>
        <div className="text-center">
          <button type="button" onClick={onBack} className="text-xs text-uleam-red hover:underline">
            Volver a inicio de sesión
          </button>
        </div>
      </form>
    </div>
  );
}

export default function LoginPage() {
  const { currentUser } = useApp();
  const [step, setStep] = useState('login'); // 'login' | 'recovery-1' | 'recovery-2'

  if (currentUser) return <Navigate to={homePathFor(currentUser.role)} replace />;

  return (
    <section className="min-h-[80vh] flex flex-col justify-center items-center">
      {step === 'login' && <LoginCard onRecover={() => setStep('recovery-1')} />}
      {step === 'recovery-1' && <RecoveryCodeCard onValidated={() => setStep('recovery-2')} onBack={() => setStep('login')} />}
      {step === 'recovery-2' && <NewPasswordCard onDone={() => setStep('login')} onBack={() => setStep('login')} />}
    </section>
  );
}
