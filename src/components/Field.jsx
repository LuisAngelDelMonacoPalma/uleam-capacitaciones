/* Campo de formulario: etiqueta, control, regla (hint) y mensaje de error.
   El control (input, select, textarea) se pasa como función para recibir los atributos de accesibilidad. */
export function inputClass(error, extra = '') {
  const border = error ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-uleam-red';
  return `w-full px-3 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:border-transparent ${border} ${extra}`;
}

export default function Field({ id, label, error, hint, example, className = '', children }) {
  const describedBy = `${id}-desc`;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-xs font-bold text-gray-700 mb-1">
          {label}
        </label>
      )}
      {children({ id, 'aria-invalid': error ? 'true' : 'false', 'aria-describedby': describedBy })}
      <div id={describedBy}>
        {error ? (
          <p className="text-xs text-red-600 mt-1" role="alert">
            {error}
          </p>
        ) : (
          hint && (
            <p className="text-[11px] text-gray-400 mt-1">
              {hint}
              {example ? ` Ej: ${example}` : ''}
            </p>
          )
        )}
      </div>
    </div>
  );
}
