import { describe, expect, it } from 'vitest';
import { FALLBACK_COUNTRIES, loadCountries, parseCountries } from './countries';

const many = Array.from({ length: 60 }, (_, i) => ({ name: { common: `Pais ${i}` }, translations: { spa: { common: `País ${String(i).padStart(2, '0')}` } } }));
const ok = (data) => async () => ({ ok: true, json: async () => data });

describe('parseCountries', () => {
  it('usa el nombre en español, quita repetidos y ordena', () => {
    const data = [{ name: { common: 'Spain' }, translations: { spa: { common: 'España' } } }, { name: { common: 'Peru' } }, { name: { common: 'Peru' } }, {}, null];
    expect(parseCountries(data)).toEqual(['España', 'Peru']);
  });
  it('devuelve lista vacía si la respuesta no es un arreglo', () => {
    expect(parseCountries({ message: 'x' })).toEqual([]);
  });
});

describe('loadCountries', () => {
  it('obtiene la lista del servicio', async () => {
    const r = await loadCountries(ok(many));
    expect(r.source).toBe('api');
    expect(r.countries).toHaveLength(60);
  });
  it('usa la lista local si el servicio responde con error', async () => {
    const r = await loadCountries(async () => ({ ok: false, status: 500 }));
    expect(r).toEqual({ countries: FALLBACK_COUNTRIES, source: 'local' });
  });
  it('usa la lista local si no hay red', async () => {
    const r = await loadCountries(async () => { throw new TypeError('Failed to fetch'); });
    expect(r.source).toBe('local');
  });
  it('rechaza una respuesta incompleta', async () => {
    const r = await loadCountries(ok(many.slice(0, 3)));
    expect(r.source).toBe('local');
  });
  it('la lista local incluye Ecuador', () => {
    expect(FALLBACK_COUNTRIES).toContain('Ecuador');
  });
});
