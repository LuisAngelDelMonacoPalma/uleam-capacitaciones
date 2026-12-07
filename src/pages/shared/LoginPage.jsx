import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo-uleam.png';
import Field, { inputClass } from '../../components/Field';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { homePathFor } from '../../utils/routes';
import { loginSchema, newPasswordSchema, recoveryEmailSchema } from '../../validation/schemas';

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

function SupabaseConfigNotice() {
  return (
    <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-lg p-3 text-xs space-y-1.5">
      <p className="font-bold flex items-center gap-1.5">
        <i className="fa-solid fa-triangle-exclamation text-amber-600"></i>
        Base de datos Supabase pendiente de configurar
      </p>
      <p>
        Crea un archivo <code className="bg-amber-100 px-1 rounded">.env</code> a partir de{' '}
        <code className="bg-amber-100 px-1 rounded">.env.example</code> con{' '}
        <code className="bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code> y{' '}
        <code className="bg-amber-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>, y ejecuta{' '}
        <code className="bg-amber-100 px-1 rounded">supabase/schema.sql</code> en tu proyecto de Supabase.
      </p>
    </div>
  );
}

function LoginCard({ onRecover }) {
  const { login, supabaseConfigured } = useApp();
  const navigate = useNavigate();
  const form = useForm({ email: '', password: '' }, loginSchema);
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    if (Object.keys(errors).length > 0) return;

    setAuthError('');
    setSubmitting(true);
    try {
      const { email, password } = form.getCleanValues();
      const user = await login(email, password);
      navigate(homePathFor(user.role));
    } catch (error) {
      setAuthError(error?.message || 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 w-full max-w-md space-y-5">
      <div className="text-center">
        <img src={logo} alt="Logo ULEAM" className="mx-auto w-24 h-24 object-contain mb-3" />
        <h2 className="text-xl font-bold text-uleam-red uppercase tracking-wide">ULEAM Capacitaciones</h2>
        <p className="text-xs text-gray-500 mt-1">Ingresa tus credenciales institucionales</p>
      </div>

      {!supabaseConfigured && <SupabaseConfigNotice />}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field
          id="login-email"
          label="Correo institucional"
          error={form.errors.email}
          hint={loginSchema.email.hint}
          example={loginSchema.email.example}
        >
          {(a11y) => (
            <input
              type="email"
              placeholder="ejemplo@uleam.edu.ec"
              autoComplete="username"
              {...a11y}
              value={form.values.email}
              onChange={(event) => {
                setAuthError('');
                form.setValue('email', event.target.value);
              }}
              onBlur={() => form.onBlur('email')}
              className={inputClass(form.errors.email || authError)}
            />
          )}
        </Field>

        <PasswordField
          id="login-password"
          label="Contraseña"
          autoComplete="current-password"
          error={form.errors.password}
          value={form.values.password}
          onChange={(event) => {
            setAuthError('');
            form.setValue('password', event.target.value);
          }}
          onBlur={() => form.onBlur('password')}
        />

        {authError && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2 font-medium">
            {authError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !supabaseConfigured}
          className="w-full bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 text-white font-bold py-2.5 rounded-md shadow transition duration-150 text-sm"
        >
          {submitting ? 'Ingresando...' : 'Ingresar'}
        </button>

        <div className="text-center">
          <button type="button" onClick={onRecover} className="text-xs text-uleam-red hover:underline font-medium">
            ¿Olvidaste tu contraseña?
          </button>
        </div>
      </form>

      <p className="text-[11px] text-gray-400 text-center border-t pt-4">
        Si aún no tienes cuenta, solicita al Administrador de la plataforma la creación de tu usuario.
      </p>
    </div>
  );
}

function RecoveryEmailCard({ onBack }) {
  const { sendPasswordReset, supabaseConfigured } = useApp();
  const { showToast } = useToast();
  const form = useForm({ email: '' }, recoveryEmailSchema);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    if (Object.keys(errors).length > 0) return;

    setSending(true);
    setErrorMsg('');
    try {
      const targetEmail = form.getCleanValues().email;
      await sendPasswordReset(targetEmail);
      setSentTo(targetEmail);
      showToast('Revisa tu correo para restablecer la contraseña.');
    } catch (error) {
      setErrorMsg(error?.message || 'No se pudo enviar el correo de recuperación.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 w-full max-w-md space-y-5">
      <div className="text-center">
        <h2 className="text-xl font-bold text-uleam-red">Recuperar contraseña</h2>
        <p className="text-xs text-gray-600 mt-2">
          Ingresa tu correo institucional y te enviaremos un enlace seguro para restablecer tu contraseña.
        </p>
      </div>

      {sentTo ? (
        <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-4 text-xs space-y-2 text-center">
          <i className="fa-solid fa-envelope-circle-check text-2xl text-green-600"></i>
          <p className="font-semibold">Enlace enviado a {sentTo}</p>
          <p>Abre el correo y sigue el enlace para establecer tu nueva contraseña.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field
            id="recovery-email"
            label={recoveryEmailSchema.email.label}
            error={form.errors.email || errorMsg}
            hint={recoveryEmailSchema.email.hint}
            example={recoveryEmailSchema.email.example}
          >
            {(a11y) => (
              <input
                type="email"
                placeholder="ejemplo@uleam.edu.ec"
                autoComplete="email"
                {...a11y}
                value={form.values.email}
                onChange={(event) => {
                  setErrorMsg('');
                  form.setValue('email', event.target.value);
                }}
                onBlur={() => form.onBlur('email')}
                className={inputClass(form.errors.email || errorMsg)}
              />
            )}
          </Field>

          <button
            type="submit"
            disabled={sending || !supabaseConfigured}
            className="w-full bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 text-white font-bold py-2.5 rounded-md text-sm transition"
          >
            {sending ? 'Enviando...' : 'Enviar enlace de recuperación'}
          </button>
        </form>
      )}

      <div className="text-center">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 border bg-white hover:bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition"
        >
          <i className="fa-solid fa-arrow-left"></i> Volver a inicio de sesión
        </button>
      </div>
    </div>
  );
}

function NewPasswordCard({ onDone }) {
  const { updatePassword, logout } = useApp();
  const { showToast } = useToast();
  const form = useForm({ password: '', confirm: '' }, newPasswordSchema);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleCancel = async () => {
    setSaving(true);
    try {
      await logout();
      onDone();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setErrorMsg('');
    try {
      await updatePassword(form.values.password);
      showToast('Contraseña actualizada correctamente. Inicia sesión.');
      onDone();
    } catch (error) {
      setErrorMsg(error?.message || 'No se pudo actualizar la contraseña.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 w-full max-w-md space-y-5">
      <div className="text-center">
        <h2 className="text-xl font-bold text-uleam-red">Establecer nueva contraseña</h2>
        <p className="text-xs text-gray-500 mt-1">Ingresa y confirma tu nueva clave de acceso</p>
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
        {errorMsg && (
          <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {errorMsg}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="w-full bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 text-white font-bold py-2.5 rounded-md text-sm transition"
        >
          {saving ? 'Guardando...' : 'Cambiar contraseña'}
        </button>
      </form>
      <div className="text-center">
        <button
          type="button"
          disabled={saving}
          onClick={handleCancel}
          className="inline-flex items-center gap-1.5 border bg-white hover:bg-gray-100 disabled:opacity-60 text-gray-700 px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition"
        >
          <i className="fa-solid fa-arrow-left"></i> Cancelar y volver a inicio de sesión
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const { currentUser, authLoading, passwordRecoveryMode } = useApp();
  const [step, setStep] = useState('login'); // 'login' | 'recovery'

  if (authLoading) {
    return (
      <section className="min-h-[80vh] flex flex-col justify-center items-center text-gray-500 gap-3">
        <i className="fa-solid fa-spinner fa-spin text-3xl text-uleam-red"></i>
        <p className="text-sm font-medium">Verificando sesión...</p>
      </section>
    );
  }

  if (passwordRecoveryMode) {
    return (
      <section className="min-h-[80vh] flex flex-col justify-center items-center">
        <NewPasswordCard onDone={() => setStep('login')} />
      </section>
    );
  }

  if (currentUser) return <Navigate to={homePathFor(currentUser.role)} replace />;

  return (
    <section className="min-h-[80vh] flex flex-col justify-center items-center">
      {step === 'login' && <LoginCard onRecover={() => setStep('recovery')} />}
      {step === 'recovery' && <RecoveryEmailCard onBack={() => setStep('login')} />}
    </section>
  );
}
