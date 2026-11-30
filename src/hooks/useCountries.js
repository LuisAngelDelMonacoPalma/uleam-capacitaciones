import { useEffect, useState } from 'react';
import { loadCountries } from '../services/countries';

/* Carga la lista de países desde el servicio web. `source` es 'loading' | 'api' | 'cache' | 'local'. */
export function useCountries() {
  const [state, setState] = useState({ countries: [], source: 'loading' });
  useEffect(() => {
    let active = true;
    loadCountries().then((result) => { if (active) setState(result); });
    return () => { active = false; };
  }, []);
  return state;
}
