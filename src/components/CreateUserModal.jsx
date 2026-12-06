import { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { GENDERS } from '../data/seed';
import { useCountries } from '../hooks/useCountries';
import { useForm } from '../hooks/useForm';
import { getTodayISO } from '../utils/dates';
import { CREATABLE_USER_ROLES, createUserSchema } from '../validation/schemas';
import Field, { inputClass } from './Field';
import Modal from './Modal';

const DRAFT_KEY = 'uleam_user_draft';
const INITIAL_VALUES = {
  email: '',
  password: '',
  role: 'estudiante',
  name: '',
  dni: '',
  phone: '',
  country: 'Ecuador',
  nationality: 'Ecuatoriana',
  address: '',
  dob: '',
  gender: 'Masculino',
};

const FIELDS = Object.keys(createUserSchema);

function loadDraft() {
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

function saveDraft(values) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
  } catch (error) {
    console.warn('No se pudo guardar el borrador:', error);
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    console.warn('No se pudo limpiar el borrador:', error);
  }
}

export default function CreateUserModal({ onClose }) {
  const { createUser } = useApp();
  const { showToast } = useToast();
  const { countries, source } = useCountries();
  
  const draft = loadDraft();
  const initialValues = draft || INITIAL_VALUES;
  
  const form = useForm(initialValues, createUserSchema);
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState('');
  const [hasDraft, setHasDraft] = useState(!!draft);

  useEffect(() => {
    setHasDraft(!!loadDraft());
  }, []);

  const currentCountry = form.values.country;
  const countryOptions = currentCountry && !countries.includes(currentCountry) ? [currentCountry, ...countries] : countries;

  const bind = (name) => ({
    value: form.values[name],
    onChange: (event) => {
      setServerError('');
      form.setValue(name, event.target.value);
      saveDraft(form.values);
      setHasDraft(true);
    },
    onBlur: () => form.onBlur(name),
  });

  const fieldProps = (name) => ({
    id: `create-user-${name}`,
    label: createUserSchema[name].label,
    hint: createUserSchema[name].hint,
    example: createUserSchema[name].example,
    error: form.errors[name],
  });

  const handleSaveDraft = () => {
    saveDraft(form.getCleanValues());
    setHasDraft(true);
    showToast('Borrador de usuario guardado localmente.');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    const firstInvalid = FIELDS.find((name) => errors[name]);
    if (firstInvalid) {
      document.getElementById(`create-user-${firstInvalid}`)?.focus();
      return;
    }

    setSaving(true);
    setServerError('');
    try {
      const values = form.getCleanValues();
      const created = await createUser({ ...values, password: form.values.password });
      clearDraft();
      setHasDraft(false);
      showToast(`Usuario "${created.name}" (${created.role}) creado correctamente.`);
      onClose();
    } catch (error) {
      setServerError(error?.message || 'No se pudo crear el usuario.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={saving ? undefined : onClose} labelledBy="create-user-title">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden border border-gray-200">
        <div className="bg-uleam-red text-white p-4 flex justify-between items-center">
          <h3 id="create-user-title" className="font-bold text-base flex items-center gap-2">
            <i className="fa-solid fa-user-plus"></i> Crear nuevo usuario
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="text-white hover:text-gray-200 text-lg disabled:opacity-50"
            aria-label="Cerrar"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 max-h-[82vh] overflow-y-auto text-sm">
          {serverError && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2 font-medium">
              {serverError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field {...fieldProps('email')}>
              {(a11y) => <input type="email" placeholder="usuario@uleam.edu.ec" {...a11y} {...bind('email')} className={inputClass(form.errors.email)} />}
            </Field>

            <Field {...fieldProps('password')}>
              {(a11y) => (
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                    {...a11y}
                    value={form.values.password}
                    onChange={(event) => {
                      setServerError('');
                      form.setValue('password', event.target.value);
                      saveDraft({ ...form.values, password: event.target.value });
                      setHasDraft(true);
                    }}
                    onBlur={() => form.onBlur('password')}
                    className={inputClass(form.errors.password, 'pr-10')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                    aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    <i className={`fa-regular ${showPass ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                  </button>
                </div>
              )}
            </Field>

            <Field {...fieldProps('role')}>
              {(a11y) => (
                <select {...a11y} {...bind('role')} className={inputClass(form.errors.role, 'bg-white')}>
                  {CREATABLE_USER_ROLES.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              )}
            </Field>

            <Field {...fieldProps('name')}>
              {(a11y) => <input type="text" {...a11y} {...bind('name')} className={inputClass(form.errors.name)} />}
            </Field>

            <Field {...fieldProps('dni')}>
              {(a11y) => <input type="text" inputMode="numeric" {...a11y} {...bind('dni')} className={inputClass(form.errors.dni)} />}
            </Field>

            <Field {...fieldProps('phone')}>
              {(a11y) => <input type="tel" inputMode="numeric" {...a11y} {...bind('phone')} className={inputClass(form.errors.phone)} />}
            </Field>

            <Field {...fieldProps('country')}>
              {(a11y) => (
                <>
                  <select {...a11y} {...bind('country')} className={inputClass(form.errors.country, 'bg-white')}>
                    <option value="">Seleccione...</option>
                    {countryOptions.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                  {source === 'loading' && <p className="text-[10px] text-gray-400 mt-0.5">Cargando lista de países…</p>}
                </>
              )}
            </Field>

            <Field {...fieldProps('nationality')}>
              {(a11y) => <input type="text" {...a11y} {...bind('nationality')} className={inputClass(form.errors.nationality)} />}
            </Field>

            <Field {...fieldProps('address')}>
              {(a11y) => <input type="text" {...a11y} {...bind('address')} className={inputClass(form.errors.address)} />}
            </Field>

            <Field {...fieldProps('dob')}>
              {(a11y) => <input type="date" max={getTodayISO()} {...a11y} {...bind('dob')} className={inputClass(form.errors.dob)} />}
            </Field>

            <Field {...fieldProps('gender')}>
              {(a11y) => (
                <select {...a11y} {...bind('gender')} className={inputClass(form.errors.gender, 'bg-white')}>
                  <option value="">Seleccione...</option>
                  {GENDERS.map((gender) => (
                    <option key={gender} value={gender}>{gender}</option>
                  ))}
                </select>
              )}
            </Field>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t">
            <button type="button" disabled={saving} onClick={onClose} className="px-4 py-2 border text-gray-600 rounded text-xs font-bold disabled:opacity-50">
              Cancelar
            </button>
            {hasDraft && (
              <button type="button" disabled={saving} onClick={handleSaveDraft} className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded text-xs font-bold disabled:opacity-50">
                Guardar Borrador
              </button>
            )}
            <button type="submit" disabled={saving} className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 text-white rounded text-xs font-bold shadow">
              {saving ? 'Creando usuario...' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
