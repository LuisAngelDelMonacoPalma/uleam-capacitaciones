import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { GENDERS } from '../data/seed';
import { useCountries } from '../hooks/useCountries';
import { useForm } from '../hooks/useForm';
import { getTodayISO } from '../utils/dates';
import { profileSchema } from '../validation/schemas';
import Avatar from './Avatar';
import Field, { inputClass } from './Field';
import Modal from './Modal';

const EDITABLE = Object.keys(profileSchema);
const SOURCE_LABEL = {
  loading: 'Cargando lista de países…',
  api: 'Lista obtenida del servicio web del Banco Mundial.',
  cache: 'Sin conexión con el servicio: se usa la última lista guardada.',
  local: 'Sin conexión con el servicio: se usa una lista reducida.',
};
const LOCKED_CLASS = 'bg-gray-100 text-gray-500 cursor-not-allowed';

/* Perfil de usuario. El correo institucional y la cédula se muestran pero no se pueden modificar:
   el campo es de solo lectura y, además, `updateUser` (AppContext) ignora esos datos al guardar. */
export default function ProfileModal({ userId, onClose }) {
  const { users, updateUser } = useApp();
  const { showToast } = useToast();
  const user = users.find((u) => u.id === userId);

  const { countries, source } = useCountries();
  const form = useForm(
    Object.fromEntries(EDITABLE.map((name) => [name, user?.[name] ?? ''])),
    profileSchema,
  );

  if (!user) return null;

  // El valor ya guardado siempre debe poder mostrarse, aunque no esté en la lista cargada
  const current = form.values.country;
  const countryOptions = current && !countries.includes(current) ? [current, ...countries] : countries;

  const handleSubmit = (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    const firstInvalid = EDITABLE.find((name) => errors[name]);
    if (firstInvalid) {
      document.getElementById(`prof-${firstInvalid}`)?.focus();
      return;
    }
    updateUser(userId, form.getCleanValues());
    showToast('Perfil actualizado correctamente.');
    onClose();
  };

  // Propiedades comunes de cada campo editable
  const bind = (name) => ({
    value: form.values[name],
    onChange: (event) => form.setValue(name, event.target.value),
    onBlur: () => form.onBlur(name),
  });

  const fieldProps = (name) => ({
    id: `prof-${name}`,
    label: profileSchema[name].label,
    hint: profileSchema[name].hint,
    example: profileSchema[name].example,
    error: form.errors[name],
  });

  return (
    <Modal onClose={onClose} labelledBy="profile-title">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-200">
        <div className="bg-uleam-red text-white p-4 flex justify-between items-center">
          <h3 id="profile-title" className="font-bold text-base flex items-center gap-2">
            <i className="fa-solid fa-user-gear"></i> Perfil de Usuario / Editor
          </h3>
          <button type="button" onClick={onClose} className="text-white hover:text-gray-200 text-lg" aria-label="Cerrar perfil">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-sm">
          <div className="flex items-center space-x-4">
            <Avatar name={user.name} className="w-16 h-16 text-2xl border-2 border-uleam-red" />
            <div>
              <h4 className="font-bold text-base text-gray-800">{user.name}</h4>
              <span className="bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded font-semibold uppercase">{user.role}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field {...fieldProps('name')}>
              {(a11y) => <input type="text" {...a11y} {...bind('name')} className={inputClass(form.errors.name)} />}
            </Field>

            {/* Solo lectura */}
            <Field id="prof-email" label="Correo institucional" hint="No se puede modificar.">
              {(a11y) => (
                <input type="email" {...a11y} value={user.email} readOnly aria-readonly="true" title="Este dato no se puede modificar" className={inputClass('', LOCKED_CLASS)} />
              )}
            </Field>

            <Field {...fieldProps('phone')}>
              {(a11y) => <input type="tel" inputMode="numeric" {...a11y} {...bind('phone')} className={inputClass(form.errors.phone)} />}
            </Field>

            {/* Solo lectura */}
            <Field id="prof-dni" label="Cédula" hint="No se puede modificar.">
              {(a11y) => (
                <input type="text" {...a11y} value={user.dni} readOnly aria-readonly="true" title="Este dato no se puede modificar" className={inputClass('', LOCKED_CLASS)} />
              )}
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
                  <p data-testid="countries-source" className="text-[10px] text-gray-400 mt-0.5">{SOURCE_LABEL[source]}</p>
                </>
              )}
            </Field>

            <Field {...fieldProps('nationality')}>
              {(a11y) => <input type="text" {...a11y} {...bind('nationality')} className={inputClass(form.errors.nationality)} />}
            </Field>

            <Field {...fieldProps('address')}>
              {(a11y) => <input type="text" {...a11y} {...bind('address')} className={inputClass(form.errors.address)} />}
            </Field>

            <Field {...fieldProps('personalEmail')}>
              {(a11y) => <input type="email" {...a11y} {...bind('personalEmail')} className={inputClass(form.errors.personalEmail)} />}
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
            <button type="button" onClick={onClose} className="px-4 py-2 border text-gray-600 rounded text-xs font-bold">Cancelar</button>
            <button type="submit" className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white rounded text-xs font-bold shadow">Guardar cambios</button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
