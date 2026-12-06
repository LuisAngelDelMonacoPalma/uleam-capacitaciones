import { uid } from '../../utils/ids';
import { MIN_QUIZ_QUESTIONS } from '../../utils/quiz';

export function createEmptyOption(isCorrect = false) {
  return { id: uid('opt'), text: '', isCorrect };
}

export function createEmptyQuestion() {
  return {
    id: uid('q'),
    prompt: '',
    allowMultiple: false,
    options: [
      createEmptyOption(true),
      createEmptyOption(false),
      createEmptyOption(false),
      createEmptyOption(false),
    ],
  };
}

export default function QuizEditorFields({ questions, onChange, error }) {
  const addQuestion = () => {
    onChange([...questions, createEmptyQuestion()]);
  };

  const removeQuestion = (qId) => {
    onChange(questions.filter((q) => q.id !== qId));
  };

  const updateQuestion = (qId, updater) => {
    onChange(questions.map((q) => (q.id === qId ? updater(q) : q)));
  };

  const setAllowMultiple = (qId, allowMultiple) => {
    updateQuestion(qId, (q) => {
      if (allowMultiple) return { ...q, allowMultiple: true };
      let keptOne = false;
      const options = q.options.map((opt) => {
        if (opt.isCorrect && !keptOne) {
          keptOne = true;
          return opt;
        }
        return { ...opt, isCorrect: false };
      });
      if (!keptOne && options.length > 0) {
        options[0] = { ...options[0], isCorrect: true };
      }
      return { ...q, allowMultiple: false, options };
    });
  };

  const toggleCorrect = (qId, optionId) => {
    updateQuestion(qId, (q) => ({
      ...q,
      options: q.options.map((opt) => {
        if (q.allowMultiple) {
          // Prevent marking all options as correct
          const currentlyCorrect = q.options.filter((o) => o.isCorrect).length;
          const willBeCorrect = opt.id === optionId ? !opt.isCorrect : opt.isCorrect;
          const newCorrectCount = currentlyCorrect + (willBeCorrect ? 1 : 0) - (opt.isCorrect ? 1 : 0);
          
          if (willBeCorrect && newCorrectCount >= q.options.length) {
            // Prevent marking all as correct
            return opt;
          }
          return opt.id === optionId ? { ...opt, isCorrect: !opt.isCorrect } : opt;
        }
        return { ...opt, isCorrect: opt.id === optionId };
      }),
    }));
  };

  const updateOptionText = (qId, optionId, text) => {
    updateQuestion(qId, (q) => ({
      ...q,
      options: q.options.map((opt) => (opt.id === optionId ? { ...opt, text } : opt)),
    }));
  };

  const addOption = (qId) => {
    updateQuestion(qId, (q) => {
      if (q.options.length >= 10) return q;
      return { ...q, options: [...q.options, createEmptyOption(false)] };
    });
  };

  const removeOption = (qId, optionId) => {
    updateQuestion(qId, (q) => {
      if (q.options.length <= 2) return q;
      return { ...q, options: q.options.filter((opt) => opt.id !== optionId) };
    });
  };

  return (
    <div className="space-y-3 border-t pt-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-gray-800">
            Preguntas del cuestionario ({questions.length} / mínimo {MIN_QUIZ_QUESTIONS} para publicar)
          </p>
          <p className="text-[11px] text-gray-500">
            Solo selección múltiple (una sola respuesta o varias respuestas correctas). Se aprueba con 70%.
          </p>
        </div>
        <button
          type="button"
          onClick={addQuestion}
          className="bg-uleam-green hover:bg-uleam-greenHover text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0"
        >
          <i className="fa-solid fa-plus"></i> Agregar pregunta
        </button>
      </div>

      {error && (
        <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2 font-medium">
          {error}
        </p>
      )}

      {questions.length === 0 && (
        <p className="text-xs text-gray-400 italic py-4 text-center border border-dashed rounded-lg">
          Aún no has agregado preguntas. Haz clic en &quot;Agregar pregunta&quot; o guarda un borrador para continuar luego.
        </p>
      )}

      <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
        {questions.map((question, qIndex) => (
          <div key={question.id} className="bg-gray-50 border rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-uleam-red">Pregunta {qIndex + 1}</span>
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Tipo de respuesta pregunta ${qIndex + 1}`}
                  value={question.allowMultiple ? 'multiple' : 'single'}
                  onChange={(event) => setAllowMultiple(question.id, event.target.value === 'multiple')}
                  className="text-xs border rounded px-2 py-1 bg-white text-gray-700 font-medium"
                >
                  <option value="single">Una sola respuesta</option>
                  <option value="multiple">Varias respuestas</option>
                </select>
                <button
                  type="button"
                  onClick={() => removeQuestion(question.id)}
                  className="text-red-600 hover:text-red-800 text-xs px-1.5 py-1"
                  aria-label={`Eliminar pregunta ${qIndex + 1}`}
                >
                  <i className="fa-solid fa-trash"></i>
                </button>
              </div>
            </div>

            <input
              type="text"
              placeholder={`Escribe el enunciado de la pregunta ${qIndex + 1}...`}
              value={question.prompt}
              onChange={(event) =>
                updateQuestion(question.id, (q) => ({ ...q, prompt: event.target.value }))
              }
              className="w-full px-3 py-1.5 border rounded-md text-xs bg-white focus:outline-none focus:ring-2 focus:ring-uleam-red"
            />

            <div className="space-y-1.5 pl-1">
              <p className="text-[11px] text-gray-500">
                {question.allowMultiple
                  ? 'Marca todas las respuestas correctas:'
                  : 'Marca la única respuesta correcta:'}
              </p>
              {question.options.map((option, optIndex) => (
                <div key={option.id} className="flex items-center gap-2">
                  <input
                    type={question.allowMultiple ? 'checkbox' : 'radio'}
                    name={`correct-${question.id}`}
                    checked={Boolean(option.isCorrect)}
                    onChange={() => toggleCorrect(question.id, option.id)}
                    aria-label={`Marcar opción ${optIndex + 1} de la pregunta ${qIndex + 1} como correcta`}
                    className="text-uleam-green focus:ring-uleam-green shrink-0"
                  />
                  <input
                    type="text"
                    placeholder={`Opción ${optIndex + 1}`}
                    value={option.text}
                    onChange={(event) => updateOptionText(question.id, option.id, event.target.value)}
                    className="flex-1 px-2.5 py-1 border rounded text-xs bg-white focus:outline-none focus:ring-1 focus:ring-uleam-red"
                  />
                  {question.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(question.id, option.id)}
                      className="text-gray-400 hover:text-red-600 text-xs px-1"
                      aria-label={`Eliminar opción ${optIndex + 1}`}
                    >
                      <i className="fa-solid fa-xmark"></i>
                    </button>
                  )}
                </div>
              ))}
              {question.options.length < 6 && (
                <button
                  type="button"
                  onClick={() => addOption(question.id)}
                  className="text-[11px] font-bold text-blue-600 hover:underline pt-0.5"
                >
                  + Agregar opción
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
