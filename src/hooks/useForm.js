import { useCallback, useState } from 'react';
import { trimValues, validateField, validateForm } from '../validation/rules';

/* Estado de un formulario con validación.
   - Valida un campo al salir de él (blur) y, una vez tocado, en cada cambio.
   - `validateAll()` valida todo el esquema (se usa al enviar) y marca todos los campos como tocados.
   - `getCleanValues()` entrega los valores sin espacios sobrantes. */
export function useForm(initialValues, schema) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const setValue = useCallback(
    (name, value) => {
      const next = { ...values, [name]: value };
      setValues(next);
      if (touched[name] && schema[name]) {
        setErrors((prev) => ({ ...prev, [name]: validateField(value, schema[name], next) }));
      }
      // Si cambia un campo del que depende otro ya tocado (p. ej. contraseña y su confirmación), se revalida.
      Object.keys(schema).forEach((other) => {
        if (other !== name && touched[other]) {
          setErrors((prev) => ({ ...prev, [other]: validateField(next[other], schema[other], next) }));
        }
      });
    },
    [values, touched, schema],
  );

  const setValueAndValidate = useCallback(
    (name, value) => {
      const next = { ...values, [name]: value };
      setValues(next);
      setTouched((prev) => ({ ...prev, [name]: true }));
      setErrors((prev) => ({ ...prev, [name]: validateField(value, schema[name], next) }));
    },
    [values, schema],
  );

  const onBlur = useCallback(
    (name) => {
      setTouched((prev) => ({ ...prev, [name]: true }));
      setErrors((prev) => ({ ...prev, [name]: validateField(values[name], schema[name], values) }));
    },
    [values, schema],
  );

  const validateAll = useCallback(() => {
    const found = validateForm(values, schema);
    setErrors(found);
    setTouched(Object.fromEntries(Object.keys(schema).map((name) => [name, true])));
    return found;
  }, [values, schema]);

  const reset = useCallback((next) => {
    setValues(next);
    setErrors({});
    setTouched({});
  }, []);

  const getCleanValues = useCallback(() => trimValues(values), [values]);

  return { values, errors, setValue, setValueAndValidate, onBlur, validateAll, reset, getCleanValues };
}
