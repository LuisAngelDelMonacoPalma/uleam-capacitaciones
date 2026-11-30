import { useState } from 'react';
import Field, { inputClass } from '../../components/Field';
import Modal from '../../components/Modal';
import { useForm } from '../../hooks/useForm';
import { contentItemSchema } from '../../validation/schemas';

const TYPES = [
  { value: 'leccion', icon: 'fa-video', box: 'bg-red-100 text-uleam-red', title: 'Lección (Video / Clase)', text: 'Video explicativo de la clase', label: 'la lección' },
  { value: 'recurso', icon: 'fa-file-arrow-down', box: 'bg-blue-100 text-blue-600', title: 'Recurso (Archivo / Archivo adjunto)', text: 'PDF, Código o documento descargable', label: 'el recurso' },
  { value: 'evaluacion', icon: 'fa-list-check', box: 'bg-green-100 text-uleam-green', title: 'Evaluación (Cuestionario)', text: 'Prueba de conocimientos con preguntas', label: 'la evaluación' },
];

// Agregar un elemento a un módulo: primero se elige el tipo y luego se escribe su título (validado)
export default function AddContentModal({ onAdd, onClose }) {
  const [type, setType] = useState(null);
  const form = useForm({ title: '' }, contentItemSchema);
  const selected = TYPES.find((t) => t.value === type);

  const handleSubmit = (event) => {
    event.preventDefault();
    const errors = form.validateAll();
    if (Object.keys(errors).length > 0) return;
    onAdd(type, form.getCleanValues().title);
  };

  return (
    <Modal onClose={onClose} labelledBy="add-content-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-gray-200">
        {!selected ? (
          <>
            <h3 id="add-content-title" className="font-bold text-base text-gray-800 border-b pb-2">Elija un elemento para agregar</h3>
            <div className="grid grid-cols-1 gap-3">
              {TYPES.map((t) => (
                <button key={t.value} type="button" onClick={() => setType(t.value)} className="p-3 border rounded-lg hover:bg-gray-50 flex items-center space-x-3 text-left">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${t.box}`}><i className={`fa-solid ${t.icon}`}></i></div>
                  <div>
                    <p className="font-bold text-sm text-gray-800">{t.title}</p>
                    <p className="text-xs text-gray-500">{t.text}</p>
                  </div>
                </button>
              ))}
            </div>
            <button type="button" onClick={onClose} className="w-full py-2 border rounded-lg text-xs font-bold text-gray-600">Cancelar</button>
          </>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <h3 id="add-content-title" className="font-bold text-base text-gray-800 border-b pb-2">Título de {selected.label}</h3>
            <Field id="content-title" label="Título" error={form.errors.title} hint={contentItemSchema.title.hint} example={contentItemSchema.title.example}>
              {(a11y) => (
                <input
                  type="text"
                  autoFocus
                  {...a11y}
                  value={form.values.title}
                  onChange={(event) => form.setValue('title', event.target.value)}
                  onBlur={() => form.onBlur('title')}
                  className={inputClass(form.errors.title)}
                />
              )}
            </Field>
            <div className="flex justify-between gap-2">
              <button type="button" onClick={() => setType(null)} className="px-4 py-2 border rounded-lg text-xs font-bold text-gray-600">Volver</button>
              <button type="submit" className="px-4 py-2 bg-uleam-red hover:bg-uleam-redHover text-white rounded-lg text-xs font-bold shadow">Agregar</button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
