/* Esquemas de validación de cada formulario.
   `hint` y `example` describen la regla con el mismo formato del manual de usuario
   (tipo de dato, máximo y ejemplo), y se muestran bajo cada campo. */
import { CATEGORIES, GENDERS } from '../data/seed';
import {
  addressChars,
  digits,
  email,
  equalsDemoCode,
  lettersOnly,
  maxLength,
  minDate,
  minLength,
  noSpaces,
  notFutureDate,
  oneOf,
  required,
  sameAs,
  titleChars,
  validDate,
} from './rules';

export const DEMO_RECOVERY_CODE = '123456';

export const USER_ROLES = [
  { value: 'estudiante', label: 'Estudiante' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'admin', label: 'Administrador' },
];

export const CREATABLE_USER_ROLES = [
  { value: 'estudiante', label: 'Estudiante' },
  { value: 'instructor', label: 'Instructor' },
];

export const loginSchema = {
  email: {
    label: 'Correo institucional',
    rules: [required, email, maxLength(60)],
    hint: 'Debe tener formato de correo.',
    example: 'ejemplo@uleam.edu.ec',
  },
  password: {
    label: 'Contraseña',
    rules: [required],
    hint: 'No puede estar vacía.',
    example: '',
  },
};

export const recoveryEmailSchema = {
  email: {
    label: 'Correo institucional',
    rules: [required, email, maxLength(60)],
    hint: 'Ingresa el correo con el que está registrada tu cuenta.',
    example: 'ejemplo@uleam.edu.ec',
  },
};

export const recoveryCodeSchema = {
  code: {
    label: 'Código de recuperación',
    rules: [required, digits(6), equalsDemoCode(DEMO_RECOVERY_CODE)],
    hint: 'Debe ser numérico de 6 dígitos.',
    example: DEMO_RECOVERY_CODE,
  },
};

export const newPasswordSchema = {
  password: {
    label: 'Nueva contraseña',
    rules: [required, noSpaces, minLength(8), maxLength(64)],
    hint: 'Entre 8 y 64 caracteres, sin espacios.',
    example: '',
  },
  confirm: {
    label: 'Confirmar contraseña',
    rules: [required, sameAs('password', 'Las contraseñas no coinciden.')],
    hint: 'Debe ser igual a la nueva contraseña.',
    example: '',
  },
};

export const profileSchema = {
  name: {
    label: 'Nombre completo',
    rules: [required, lettersOnly, maxLength(60)],
    hint: 'Debe contener letras, máximo 60 caracteres.',
    example: 'Ana María Macías',
  },
  phone: {
    label: 'Teléfono',
    rules: [required, digits(10)],
    hint: 'Debe contener solo números, 10 dígitos.',
    example: '0987654321',
  },
  country: {
    label: 'País de residencia',
    rules: [required, maxLength(60)],
    hint: 'Seleccione un país de la lista.',
    example: 'Ecuador',
  },
  nationality: {
    label: 'Nacionalidad',
    rules: [required, lettersOnly, maxLength(50)],
    hint: 'Debe contener letras, máximo 50 caracteres.',
    example: 'Ecuatoriana',
  },
  address: {
    label: 'Dirección',
    rules: [required, addressChars, maxLength(60)],
    hint: 'Puede contener letras y números, máximo 60 caracteres.',
    example: 'Calle 15 Av 24',
  },
  personalEmail: {
    label: 'Correo personal',
    rules: [required, email, maxLength(60)],
    hint: 'Debe tener formato de correo.',
    example: 'anamacias@gmail.com',
  },
  dob: {
    label: 'Fecha de nacimiento',
    rules: [required, validDate, notFutureDate, minDate('1900-01-01')],
    hint: 'Formato dd/mm/aaaa; no puede ser una fecha futura.',
    example: '22/02/1990',
  },
  gender: {
    label: 'Género',
    rules: [required, oneOf(GENDERS)],
    hint: 'Seleccione una de las opciones.',
    example: 'Masculino',
  },
};

export const courseSchema = {
  title: {
    label: 'Título del curso',
    rules: [required, titleChars, maxLength(80)],
    hint: 'Letras, números y signos comunes, máximo 80 caracteres.',
    example: 'Introducción a Python',
  },
  category: {
    label: 'Categoría',
    rules: [required, oneOf(CATEGORIES.map((c) => c.value))],
    hint: 'Seleccione una de las opciones.',
    example: 'Programación',
  },
  description: {
    label: 'Descripción',
    rules: [required, maxLength(500)],
    hint: 'Máximo 500 caracteres.',
    example: 'Aprende los fundamentos de programación desde cero.',
  },
};

export const moduleTitleSchema = {
  title: {
    label: 'Nombre del módulo',
    rules: [required, maxLength(80)],
    hint: 'Máximo 80 caracteres.',
    example: 'Módulo 1: Fundamentos',
  },
};

export const contentItemSchema = {
  title: {
    label: 'Título del elemento',
    rules: [required, maxLength(80)],
    hint: 'Máximo 80 caracteres.',
    example: 'Lección 1 - Variables',
  },
};

export const createUserSchema = {
  email: {
    label: 'Correo institucional',
    rules: [required, email, maxLength(60)],
    hint: 'Será el usuario de acceso a la plataforma.',
    example: 'usuario@uleam.edu.ec',
  },
  password: {
    label: 'Contraseña inicial',
    rules: [required, noSpaces, minLength(8), maxLength(64)],
    hint: 'Entre 8 y 64 caracteres, sin espacios.',
    example: '',
  },
  role: {
    label: 'Rol en la plataforma',
    rules: [required, oneOf(CREATABLE_USER_ROLES.map((r) => r.value))],
    hint: 'Define los permisos del usuario (Estudiante o Instructor).',
    example: 'Estudiante',
  },
  dni: {
    label: 'Cédula',
    rules: [required, digits(10)],
    hint: 'Debe contener solo números, 10 dígitos.',
    example: '1314745769',
  },
  ...profileSchema,
};
