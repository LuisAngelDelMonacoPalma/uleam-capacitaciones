/* Servicio web: lista de países (API pública del Banco Mundial, sin clave y con CORS habilitado).
   Se consulta al abrir el perfil. Si el servicio no responde, se usa la última lista guardada
   en el navegador y, en último caso, una lista local mínima, para que el formulario siempre funcione. */

export const COUNTRIES_URL = 'https://api.worldbank.org/v2/es/country?format=json&per_page=400';
const CACHE_KEY = 'uleam_countries_cache';
const TIMEOUT_MS = 6000;

export const FALLBACK_COUNTRIES = [
  'Argentina', 'Bolivia', 'Brasil', 'Canadá', 'Chile', 'Colombia', 'Costa Rica', 'Cuba', 'Ecuador',
  'El Salvador', 'España', 'Estados Unidos', 'Francia', 'Alemania', 'Guatemala', 'Honduras', 'Italia',
  'México', 'Nicaragua', 'Panamá', 'Paraguay', 'Perú', 'Portugal', 'Reino Unido', 'República Dominicana',
  'Uruguay', 'Venezuela',
];

/* La respuesta es [metadatos, [países...]]. Los agregados regionales ("Mundo", "América Latina"...)
   vienen sin ciudad capital, por eso se descartan así. Devuelve nombres sin repetidos y ordenados. */
export function parseCountries(data) {
  const items = Array.isArray(data) ? data[1] : null;
  if (!Array.isArray(items)) return [];
  const names = items
    .filter((item) => typeof item?.capitalCity === 'string' && item.capitalCity.trim() !== '')
    .map((item) => item?.name)
    .filter((name) => typeof name === 'string' && name.trim() !== '')
    .map((name) => name.trim());
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, 'es'));
}

function readCache() {
  try {
    const list = JSON.parse(localStorage.getItem(CACHE_KEY));
    return Array.isArray(list) && list.length > 0 ? list : null;
  } catch {
    return null;
  }
}

function writeCache(list) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(list)); } catch { /* sin almacenamiento */ }
}

let sessionResult = null; // resultado exitoso del servicio, reutilizado mientras la página siga abierta

/* Devuelve { countries, source } donde source es 'api' | 'cache' | 'local'. Nunca lanza error. */
export async function loadCountries(fetchFn = globalThis.fetch) {
  if (sessionResult && fetchFn === globalThis.fetch) return sessionResult;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchFn(COUNTRIES_URL, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const countries = parseCountries(await response.json());
    if (countries.length < 50) throw new Error('Respuesta incompleta');
    writeCache(countries);
    const result = { countries, source: 'api' };
    if (fetchFn === globalThis.fetch) sessionResult = result;
    return result;
  } catch {
    const cached = readCache();
    if (cached) return { countries: cached, source: 'cache' };
    return { countries: [...FALLBACK_COUNTRIES], source: 'local' };
  } finally {
    clearTimeout(timer);
  }
}
