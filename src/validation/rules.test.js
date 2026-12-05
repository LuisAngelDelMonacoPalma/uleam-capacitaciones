import { describe, expect, it } from 'vitest';
import { DEFAULT_USERS } from '../data/seed';
import { getTodayISO } from '../utils/dates';
import {
  addressChars,
  digits,
  email,
  lettersOnly,
  maxLength,
  notFutureDate,
  required,
  sameAs,
  validDate,
  validateForm,
} from './rules';
import { contentItemSchema, courseSchema, createUserSchema, loginSchema, newPasswordSchema, profileSchema, recoveryEmailSchema } from './schemas';

const addDays = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return getTodayISO(d);
};

describe('required', () => {
  it('rechaza vacío y solo espacios', () => {
    expect(required('')).toBeTruthy();
    expect(required('   ')).toBeTruthy();
    expect(required(undefined)).toBeTruthy();
    expect(required(' a ')).toBeNull();
  });
});

describe('maxLength', () => {
  it('cuenta sin espacios sobrantes', () => {
    expect(maxLength(5)('12345')).toBeNull();
    expect(maxLength(5)('123456')).toBeTruthy();
    expect(maxLength(5)('  12345  ')).toBeNull();
  });
});

describe('lettersOnly', () => {
  it('acepta nombres con tildes, ñ, espacios simples, guion y apóstrofo', () => {
    ['Ana María', 'Luis Del Mónaco', 'Peña', "O'Neil", 'Pérez-Gómez'].forEach((v) => expect(lettersOnly(v)).toBeNull());
  });
  it('rechaza números, símbolos y espacios dobles', () => {
    ['Ana2', 'Ana_María', 'Ana  María', '123', 'Ana@'].forEach((v) => expect(lettersOnly(v)).toBeTruthy());
  });
  it('ignora el valor vacío (campo opcional)', () => {
    expect(lettersOnly('')).toBeNull();
  });
});

describe('digits', () => {
  it('exige exactamente n dígitos numéricos', () => {
    expect(digits(10)('0987654321')).toBeNull();
    expect(digits(10)('098765432')).toBeTruthy();
    expect(digits(10)('09876543210')).toBeTruthy();
    expect(digits(10)('098765432a')).toBeTruthy();
    expect(digits(10)('098 765 4321')).toBeTruthy();
  });
});

describe('email', () => {
  it('valida el formato', () => {
    ['a@b.co', 'estudiante@uleam.edu.ec', 'nombre.apellido@gmail.com'].forEach((v) => expect(email(v)).toBeNull());
    ['a', 'a@b', 'a@b.', '@b.com', 'a b@c.com'].forEach((v) => expect(email(v)).toBeTruthy());
  });
});

describe('addressChars', () => {
  it('acepta letras, números y signos comunes de dirección', () => {
    ['Calle 15 Av 24', 'Barrio María Auxiliadora #2', 'Av. 4 de Noviembre, Manta'].forEach((v) => expect(addressChars(v)).toBeNull());
  });
  it('rechaza caracteres extraños', () => {
    ['<script>', '@@@', '  '].forEach((v) => expect(addressChars(v) ?? required(v)).toBeTruthy());
  });
});

describe('fecha de nacimiento', () => {
  it('rechaza fechas futuras y acepta hoy y el pasado', () => {
    expect(notFutureDate(addDays(1))).toBeTruthy();
    expect(notFutureDate(addDays(365))).toBeTruthy();
    expect(notFutureDate(getTodayISO())).toBeNull();
    expect(notFutureDate('1999-12-31')).toBeNull();
  });
  it('rechaza fechas inexistentes', () => {
    expect(validDate('2023-02-30')).toBeTruthy();
    expect(validDate('2024-02-29')).toBeNull();
    expect(validDate('22/02/1990')).toBeTruthy();
  });
});

describe('sameAs', () => {
  it('compara con otro campo', () => {
    const rule = sameAs('password', 'No coinciden');
    expect(rule('abc12345', { password: 'abc12345' })).toBeNull();
    expect(rule('abc12345', { password: 'otra' })).toBe('No coinciden');
  });
});

describe('esquemas', () => {
  it('los usuarios de ejemplo cumplen el esquema de perfil', () => {
    DEFAULT_USERS.forEach((user) => {
      expect(validateForm(user, profileSchema)).toEqual({});
    });
  });

  it('el perfil rechaza espacios en blanco y fecha futura', () => {
    const errors = validateForm(
      { ...DEFAULT_USERS[0], name: '   ', phone: '123', dob: addDays(1) },
      profileSchema,
    );
    expect(Object.keys(errors).sort()).toEqual(['dob', 'name', 'phone']);
  });

  it('el login exige correo con formato y contraseña no vacía', () => {
    expect(validateForm({ email: 'x', password: '' }, loginSchema)).toHaveProperty('email');
    expect(validateForm({ email: 'x@uleam.edu.ec', password: '  ' }, loginSchema)).toHaveProperty('password');
    expect(validateForm({ email: 'x@uleam.edu.ec', password: 'a' }, loginSchema)).toEqual({});
  });

  it('la nueva contraseña exige 8 caracteres, sin espacios, y confirmación igual', () => {
    expect(validateForm({ password: 'corta', confirm: 'corta' }, newPasswordSchema)).toHaveProperty('password');
    expect(validateForm({ password: 'con espacio 1', confirm: 'con espacio 1' }, newPasswordSchema)).toHaveProperty('password');
    expect(validateForm({ password: 'Clave1234', confirm: 'Otra1234' }, newPasswordSchema)).toHaveProperty('confirm');
    expect(validateForm({ password: 'Clave1234', confirm: 'Clave1234' }, newPasswordSchema)).toEqual({});
  });

  it('el curso exige título, categoría y descripción sin espacios en blanco', () => {
    const base = { title: 'Introducción a Python', category: 'Programación', description: 'Texto' };
    expect(validateForm(base, courseSchema)).toEqual({});
    expect(validateForm({ ...base, title: '   ' }, courseSchema)).toHaveProperty('title');
    expect(validateForm({ ...base, description: ' ' }, courseSchema)).toHaveProperty('description');
    expect(validateForm({ ...base, category: 'Otra' }, courseSchema)).toHaveProperty('category');
    expect(validateForm({ ...base, title: 'x'.repeat(81) }, courseSchema)).toHaveProperty('title');
  });

  it('el título de un contenido no puede estar en blanco', () => {
    expect(validateForm({ title: '   ' }, contentItemSchema)).toHaveProperty('title');
    expect(validateForm({ title: 'Recurso 1: Guía_Sintaxis.pdf' }, contentItemSchema)).toEqual({});
  });

  it('el esquema de creación de usuario valida correo, contraseña, rol (solo estudiante/instructor) y cédula', () => {
    const valid = {
      ...DEFAULT_USERS[0],
      password: 'Password123',
    };
    expect(validateForm(valid, createUserSchema)).toEqual({});
    expect(validateForm({ ...valid, role: 'instructor' }, createUserSchema)).toEqual({});
    expect(validateForm({ ...valid, role: 'admin' }, createUserSchema)).toHaveProperty('role');
    expect(validateForm({ ...valid, role: 'superadmin' }, createUserSchema)).toHaveProperty('role');
    expect(validateForm({ ...valid, dni: '123' }, createUserSchema)).toHaveProperty('dni');
    expect(validateForm({ ...valid, password: 'corta' }, createUserSchema)).toHaveProperty('password');
  });

  it('el esquema de recuperación por correo exige un correo válido', () => {
    expect(validateForm({ email: 'invalido' }, recoveryEmailSchema)).toHaveProperty('email');
    expect(validateForm({ email: 'docente@uleam.edu.ec' }, recoveryEmailSchema)).toEqual({});
  });
});
