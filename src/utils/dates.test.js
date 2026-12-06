import { describe, expect, it } from 'vitest';
import { formatNotificationDate, getTodayISO } from './dates';

describe('dates', () => {
  it('getTodayISO formatea YYYY-MM-DD en hora local', () => {
    const sample = new Date(2026, 11, 6, 2, 51);
    expect(getTodayISO(sample)).toBe('2026-12-06');
  });

  it('formatNotificationDate formatea fecha y hora DD/MM/YYYY HH:mm', () => {
    const sample = new Date(2026, 11, 6, 2, 51);
    expect(formatNotificationDate(sample)).toBe('06/12/2026 02:51');
  });

  it('formatNotificationDate devuelve cadena vacía ante entradas inválidas', () => {
    expect(formatNotificationDate(null)).toBe('');
    expect(formatNotificationDate('fecha-invalida')).toBe('');
  });
});
