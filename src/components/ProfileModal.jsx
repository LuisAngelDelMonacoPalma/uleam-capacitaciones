import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { GENDERS } from '../data/seed';
import { useCountries } from '../hooks/useCountries';
import { useForm } from '../hooks/useForm';
import { getTodayISO } from '../utils/dates';
import { CREATABLE_USER_ROLES, profileSchema } from '../validation/schemas';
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

function buildProfileSnapshot({ values, role, status, canManageRole }) {
  return JSON.stringify({
    ...Object.fromEntries(EDITABLE.map((name) => [name, String(values?.[name] ?? '').trim()])),
    ...(canManageRole ? { role: role ?? 'estudiante', status: status ?? 'ACTIVO' } : {}),
  });
}

/* Perfil de usuario. El correo institucional y la cédula se muestran pero no se pueden modificar.
   Un administrador editando a otro usuario no administrador puede ajustar su rol (estudiante/instructor) o estado.
   Un administrador no puede modificar el perfil de otro administrador. */
export default function ProfileModal({ userId, onClose }) {
  const { currentUser, users, updateUser } = useApp();
  const { showToast } = useToast();
  const user = users.find((u) => u.id === userId);

  const isOtherAdmin = Boolean(user && currentUser?.role === 'admin' && user.role === 'admin' && user.id !== currentUser.id);
  const canEdit = Boolean(user && !isOtherAdmin && (currentUser?.id === user.id || currentUser?.role === 'admin'));
  const canManageRole = Boolean(user && currentUser?.role === 'admin' && currentUser?.id !== userId && user.role !== 'admin');

  const { countries, source } = useCountries();
  const form = useForm(
    Object.fromEntries(EDITABLE.map((name) => [name, user?.[name] ?? ''])),
    profileSchema,
  );
  const [role, setRole] = useState(user?.role ?? 'estudiante');
  const [status, setStatus] = useState(user?.status ?? 'ACTIVO');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  // El valor ya guardado siempre debe poder mostrarse, aunque no esté en la lista cargada
  const current = form.values.country;
  const countryOptions = current && !countries.includes(current) ? [current, ...countries] : countries;

  const initialSnapshot = buildProfileSnapshot({
    values: user,
    role: user.role ?? 'estudiante',
    status: user.status ?? 'ACTIVO',
    canManageRole,
  });
  const currentSnapshot = buildProfileSnapshot({
    values: form.values,
    role,
    status,
    canManageRole,
  });
  const hasChanges = currentSnapshot !== initialSnapshot;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canEdit) return;
    if (!hasChanges) {
      showToast('No hay cambios por guardar en el perfil.', 'info');
      return;
    }

    const errors = form.validateAll();
    const firstInvalid = EDITABLE.find((name) => errors[name]);
    if (firstInvalid) {
      document.getElementById(`prof-${firstInvalid}`)?.focus();
      return;
    }

    setSaving(true);
    try {
      const payload = form.getCleanValues();
      if (canManageRole) {
        payload.role = role;
        payload.status = status;
      }
      await updateUser(userId, payload);
      showToast('Perfil actualizado correctamente.');
      onClose();
    } catch (error) {
      showToast(error?.message || 'No se pudo actualizar el perfil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const bind = (name) => ({
    value: form.values[name],
    onChange: canEdit ? (event) => form.setValue(name, event.target.value) : undefined,
    onBlur: canEdit ? () => form.onBlur(name) : undefined,
    readOnly: !canEdit,
    disabled: !canEdit,
  });

  const fieldProps = (name) => ({
    id: `prof-${name}`,
    label: profileSchema[name].label,
    hint: canEdit ? profileSchema[name].hint : undefined,
    example: canEdit ? profileSchema[name].example : undefined,
    error: canEdit ? form.errors[name] : '',
  });

  const editableClass = (error, extra = '') => (canEdit ? inputClass(error, extra) : inputClass('', LOCKED_CLASS));

  return (
    <Modal onClose={saving ? undefined : onClose} labelledBy="profile-title">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-200">
        <div className="bg-uleam-red text-white p-4 flex justify-between items-center">
          <h3 id="profile-title" className="font-bold text-base flex items-center gap-2">
            <i className="fa-solid fa-user-gear"></i> {canEdit ? 'Perfil de Usuario / Editor' : 'Perfil de Administrador (Solo lectura)'}
          </h3>
          <button type="button" disabled={saving} onClick={onClose} className="text-white hover:text-gray-200 text-lg disabled:opacity-50" aria-label="Cerrar perfil">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-sm">
          {isOtherAdmin && (
            <p className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-md px-3 py-2 flex items-center gap-2">
              <i className="fa-solid fa-lock"></i>
              <span>Los datos de otro usuario administrador son de solo lectura y no pueden modificarse.</span>
            </p>
          )}

          <div className="flex items-center space-x-4">
            <Avatar name={user.name} className="w-16 h-16 text-2xl border-2 border-uleam-red" />
            <div>
              <h4 className="font-bold text-base text-gray-800">{user.name}</h4>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded font-semibold uppercase">{user.role}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${user.status === 'ACTIVO' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {user.status}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field {...fieldProps('name')}>
              {(a11y) => <input type="text" {...a11y} {...bind('name')} className={editableClass(form.errors.name)} />}
            </Field>

            {/* Solo lectura */}
            <Field id="prof-email" label="Correo institucional" hint="No se puede modificar.">
              {(a11y) => (
                <input type="email" {...a11y} value={user.email} readOnly aria-readonly="true" title="Este dato no se puede modificar" className={inputClass('', LOCKED_CLASS)} />
              )}
            </Field>

            <Field {...fieldProps('phone')}>
              {(a11y) => <input type="tel" inputMode="numeric" {...a11y} {...bind('phone')} className={editableClass(form.errors.phone)} />}
            </Field>

            {/* Solo lectura */}
            <Field id="prof-dni" label="Cédula" hint="No se puede modificar.">
              {(a11y) => (
                <input type="text" {...a11y} value={user.dni} readOnly aria-readonly="true" title="Este dato no se puede modificar" className={inputClass('', LOCKED_CLASS)} />
              )}
            </Field>

            {canManageRole && (
              <>
                <Field id="prof-role" label="Rol en la plataforma">
                  {(a11y) => (
                    <select {...a11y} value={role} onChange={(event) => setRole(event.target.value)} className={inputClass('', 'bg-white')}>
                      {CREATABLE_USER_ROLES.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                  )}
                </Field>

                <Field id="prof-status" label="Estado de la cuenta">
                  {(a11y) => (
                    <select {...a11y} value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass('', 'bg-white')}>
                      <option value="ACTIVO">ACTIVO</option>
                      <option value="INACTIVO">INACTIVO</option>
                    </select>
                  )}
                </Field>
              </>
            )}

            <Field {...fieldProps('country')}>
              {(a11y) => (
                <>
                  <select {...a11y} {...bind('country')} className={editableClass(form.errors.country, 'bg-white')}>
                    <option value="">Seleccione...</option>
                    {countryOptions.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                  {canEdit && <p data-testid="countries-source" className="text-[10px] text-gray-400 mt-0.5">{SOURCE_LABEL[source]}</p>}
                </>
              )}
            </Field>

            <Field {...fieldProps('nationality')}>
              {(a11y) => <input type="text" {...a11y} {...bind('nationality')} className={editableClass(form.errors.nationality)} />}
            </Field>

            <Field {...fieldProps('address')}>
              {(a11y) => <input type="text" {...a11y} {...bind('address')} className={editableClass(form.errors.address)} />}
            </Field>

            <Field {...fieldProps('dob')}>
              {(a11y) => <input type="date" max={getTodayISO()} {...a11y} {...bind('dob')} className={editableClass(form.errors.dob)} />}
            </Field>

            <Field {...fieldProps('gender')}>
              {(a11y) => (
                <select {...a11y} {...bind('gender')} className={editableClass(form.errors.gender, 'bg-white')}>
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
              {canEdit ? 'Cancelar' : 'Cerrar'}
            </button>
            {canEdit && (
              <button
                type="submit"
                disabled={saving || !hasChanges}
                title={!hasChanges ? 'Realiza algún cambio para guardar.' : undefined}
                className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover disabled:opacity-60 disabled:cursor-not-allowed text-white rounded text-xs font-bold shadow"
              >
                {saving ? 'Guardando...' : 'Guardar cambios'}
              </button>
            )}
          </div>
        </form>
      </div>
    </Modal>
  );
}
