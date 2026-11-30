import { describe, expect, it } from 'vitest';
import { FALLBACK_COUNTRIES, loadCountries, parseCountries } from './countries';

const wb = (items) => [{ page: 1, pages: 1, per_page: 400, total: items.length }, items];
const many = wb(Array.from({ length: 60 }, (_, i) => ({ id: `P${i}`, name: `País ${String(i).padStart(2, '0')}`, capitalCity: 'Capital' })));
const ok = (data) => async () => ({ ok: true, json: async () => data });

describe('parseCountries', () => {
  it('descarta agregados (sin capital), quita repetidos y ordena', () => {
    const data = wb([
      { name: 'España', capitalCity: 'Madrid' },
      { name: 'América Latina y el Caribe', capitalCity: '' },
      { name: 'Perú', capitalCity: 'Lima' },
      { name: 'Perú', capitalCity: 'Lima' },
      {}, null,
    ]);
    expect(parseCountries(data)).toEqual(['España', 'Perú']);
  });
  it('devuelve lista vacía si la respuesta no es un arreglo', () => {
    expect(parseCountries([{ message: [{ id: 'x', value: 'Invalid' }] }])).toEqual([]);
  });
});

describe('loadCountries', () => {
  it('obtiene la lista del servicio', async () => {
    const r = await loadCountries(ok(many));
    expect(r.source).toBe('api');
    expect(r.countries).toHaveLength(60);
    expect(r.countries[0]).toBe('País 00');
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
    const r = await loadCountries(ok(wb(many[1].slice(0, 3))));
    expect(r.source).toBe('local');
  });
  it('la lista local incluye Ecuador', () => {
    expect(FALLBACK_COUNTRIES).toContain('Ecuador');
  });
});
