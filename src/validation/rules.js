/* Reglas de validación reutilizables.
   Cada regla recibe el valor (y todos los valores del formulario) y devuelve un mensaje de error en español,
   o null si el valor es válido. Salvo `required`, las reglas ignoran los valores vacíos: así un campo
   opcional solo se valida cuando el usuario escribe algo. */
import { getTodayISO } from '../utils/dates';

const clean = (value) => String(value ?? '').trim();
const isEmpty = (value) => clean(value) === '';

// Letras de cualquier idioma, separadas por espacios simples, guion o apóstrofo (nombres y apellidos)
const LETTERS_ONLY = /^\p{L}+(?:[ '’-]\p{L}+)*$/u;
// Letras y números, con espacios y signos comunes de una dirección
const ADDRESS_CHARS = /^[\p{L}\p{N}][\p{L}\p{N} .,#°/-]*$/u;
// Títulos de cursos: letras, números, espacios y signos de puntuación habituales
const TITLE_CHARS = /^[\p{L}\p{N}][\p{L}\p{N} .,:;()¿?¡!+#&/'"-]*$/u;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const required = (value) => (isEmpty(value) ? 'Este campo es obligatorio.' : null);

export const maxLength = (max) => (value) =>
  clean(value).length > max ? `Debe tener máximo ${max} caracteres.` : null;

export const minLength = (min) => (value) =>
  !isEmpty(value) && clean(value).length < min ? `Debe tener mínimo ${min} caracteres.` : null;

export const lettersOnly = (value) =>
  !isEmpty(value) && !LETTERS_ONLY.test(clean(value))
    ? 'Solo puede contener letras (se permiten espacios simples, guion y apóstrofo).'
    : null;

export const digits = (length) => (value) =>
  !isEmpty(value) && !new RegExp(`^\\d{${length}}$`).test(clean(value))
    ? `Debe contener solo números y tener exactamente ${length} dígitos.`
    : null;

export const email = (value) =>
  !isEmpty(value) && !EMAIL.test(clean(value)) ? 'Debe tener formato de correo. Ej: nombre@correo.com' : null;

export const addressChars = (value) =>
  !isEmpty(value) && !ADDRESS_CHARS.test(clean(value))
    ? 'Solo puede contener letras, números, espacios y los signos . , # - / °'
    : null;

export const titleChars = (value) =>
  !isEmpty(value) && !TITLE_CHARS.test(clean(value))
    ? 'Solo puede contener letras, números, espacios y signos de puntuación comunes.'
    : null;

export const noSpaces = (value) => (/\s/.test(String(value ?? '')) ? 'No puede contener espacios.' : null);

export const oneOf = (options) => (value) =>
  !isEmpty(value) && !options.includes(clean(value)) ? 'Seleccione una de las opciones disponibles.' : null;

// Fecha en formato YYYY-MM-DD (el que entrega <input type="date">)
export const validDate = (value) => {
  if (isEmpty(value)) return null;
  const text = clean(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return 'Ingrese una fecha válida (dd/mm/aaaa).';
  const date = new Date(`${text}T00:00:00`);
  const sameDay = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
  return sameDay ? null : 'Ingrese una fecha válida (dd/mm/aaaa).';
};

export const notFutureDate = (value) =>
  !isEmpty(value) && clean(value) > getTodayISO() ? 'La fecha de nacimiento no puede ser futura.' : null;

export const minDate = (min) => (value) =>
  !isEmpty(value) && clean(value) < min ? 'Ingrese una fecha de nacimiento válida.' : null;

// Minimum age validation (e.g., 18 years)
export const minAge = (years) => (value) => {
  if (isEmpty(value)) return null;
  const text = clean(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null; // Let validDate handle format
  const birthDate = new Date(`${text}T00:00:00`);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age < years ? `Debe tener al menos ${years} años.` : null;
};

// Compara con otro campo del formulario (p. ej. confirmar contraseña)
export const sameAs = (otherField, message) => (value, values) =>
  !isEmpty(value) && value !== values?.[otherField] ? message : null;

export const equalsDemoCode = (code) => (value) =>
  !isEmpty(value) && clean(value) !== code ? 'El código ingresado no es correcto.' : null;

/** Valida un valor con la especificación de un campo ({ rules: [...] }). Devuelve el primer error o ''. */
export function validateField(value, spec, values = {}) {
  for (const rule of spec?.rules ?? []) {
    const error = rule(value, values);
    if (error) return error;
  }
  return '';
}

/** Valida todos los campos de un esquema. Devuelve un objeto { campo: mensaje } solo con los que fallan. */
export function validateForm(values, schema) {
  const errors = {};
  for (const name of Object.keys(schema)) {
    const error = validateField(values[name], schema[name], values);
    if (error) errors[name] = error;
  }
  return errors;
}

/** Copia de los valores sin espacios sobrantes al inicio ni al final (para guardar datos limpios). */
export function trimValues(values) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]),
  );
}
