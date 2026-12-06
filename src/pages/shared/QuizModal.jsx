import { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../../components/Modal';
import { QUIZ_QUESTIONS } from '../../data/seed';
import {
  DEFAULT_QUIZ_DURATION_MINUTES,
  formatQuizDuration,
  gradeQuiz,
  MAX_QUIZ_DURATION_MINUTES,
  QUIZ_PASS_RATIO,
} from '../../utils/quiz';

const formatTime = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

function normalizeLegacyQuestions() {
  return QUIZ_QUESTIONS.map((q, qIdx) => ({
    id: `legacy_${qIdx}`,
    prompt: q.question,
    allowMultiple: false,
    options: q.options.map((text, optIdx) => ({
      id: `legacy_${qIdx}_${optIdx}`,
      text,
      isCorrect: optIdx === q.answer,
    })),
  }));
}

/* Evaluación con tiempo límite e intentos ilimitados.
   Se aprueba con >= 70% y conserva la calificación más alta. */
export default function QuizModal({ item, bestResult, onFinish, onClose }) {
  const questions = useMemo(
    () => (Array.isArray(item.questions) && item.questions.length > 0 ? item.questions : normalizeLegacyQuestions()),
    [item.questions],
  );

  const parsedDuration = Number(item.durationMinutes);
  const durationMinutes =
    Number.isFinite(parsedDuration) && parsedDuration >= 1
      ? Math.min(MAX_QUIZ_DURATION_MINUTES, Math.round(parsedDuration))
      : DEFAULT_QUIZ_DURATION_MINUTES;
  const totalSeconds = durationMinutes * 60;

  const [step, setStep] = useState('intro'); // 'intro' | 'questions' | 'results'
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({}); // { [questionId]: string[] }
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [result, setResult] = useState(null);
  const finished = useRef(false);

  const total = questions.length;
  const passPercent = Math.round(QUIZ_PASS_RATIO * 100);

  const finishAttempt = (finalAnswers) => {
    if (finished.current) return;
    finished.current = true;
    const graded = gradeQuiz(questions, finalAnswers);
    setResult(graded);
    setStep('results');
    onFinish(graded);
  };

  useEffect(() => {
    if (step !== 'questions') return undefined;
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (step === 'questions' && timeLeft <= 0) finishAttempt(answers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, step]);

  const question = questions[index];
  const selectedIds = question ? (answers[question.id] ?? []) : [];

  const selectOption = (optionId) => {
    if (!question) return;
    setAnswers((prev) => {
      const current = prev[question.id] ?? [];
      if (question.allowMultiple) {
        const next = current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId];
        return { ...prev, [question.id]: next };
      }
      return { ...prev, [question.id]: [optionId] };
    });
  };

  const restartAttempt = () => {
    finished.current = false;
    setIndex(0);
    setAnswers({});
    setTimeLeft(totalSeconds);
    setResult(null);
    setStep('questions');
  };

  const goNext = () => {
    if (index === total - 1) finishAttempt(answers);
    else setIndex(index + 1);
  };

  const displayBest = useMemo(() => {
    if (!result) return bestResult;
    if (!bestResult || result.percentage > bestResult.percentage) return result;
    return bestResult;
  }, [bestResult, result]);

  return (
    <Modal labelledBy="quiz-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6 space-y-6 border border-gray-200 max-h-[90vh] overflow-y-auto">
        {step === 'intro' && (
          <div className="space-y-4 text-center">
            <h3 id="quiz-title" className="text-xl font-bold text-uleam-red">{item.title}</h3>
            <div className="bg-gray-50 p-4 rounded-lg border text-sm text-left space-y-2">
              <p><strong>Preguntas:</strong> {total}</p>
              <p><strong>Calificación mínima para aprobar:</strong> {passPercent}%</p>
              <p><strong>Tiempo límite:</strong> {formatQuizDuration(durationMinutes)}</p>
              <p><strong>Intentos permitidos:</strong> Ilimitados</p>
              <p>
                <strong>Calificación más alta:</strong>{' '}
                {bestResult ? `${bestResult.score}/${bestResult.total} (${bestResult.percentage}%)` : '—'}
              </p>
            </div>
            <div className="flex justify-center gap-3">
              <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-xs font-bold">Cancelar</button>
              <button type="button" onClick={() => setStep('questions')} className="px-6 py-2 bg-uleam-red hover:bg-uleam-redHover text-white text-xs font-bold rounded-lg shadow">
                Comenzar intento
              </button>
            </div>
          </div>
        )}

        {step === 'questions' && question && (
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <span className="text-xs font-bold text-gray-500">Pregunta {index + 1} de {total}</span>
              <span className="text-xs font-bold text-uleam-red bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
                <i className="fa-regular fa-clock mr-1"></i> <span>{formatTime(Math.max(timeLeft, 0))}</span>
              </span>
            </div>
            <fieldset className="space-y-3">
              <legend id="quiz-title" className="font-bold text-base text-gray-800">{question.prompt}</legend>
              <p className="text-[11px] text-gray-500">
                {question.allowMultiple
                  ? 'Selección múltiple: marca todas las opciones correctas (otorga puntaje parcial por aciertos).'
                  : 'Selección única: elige una respuesta.'}
              </p>
              <div className="space-y-2">
                {question.options.map((option) => (
                  <label key={option.id} className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer text-xs font-medium text-gray-700">
                    <input
                      type={question.allowMultiple ? 'checkbox' : 'radio'}
                      name={`quiz-option-${question.id}`}
                      checked={selectedIds.includes(option.id)}
                      onChange={() => selectOption(option.id)}
                      className="text-uleam-red focus:ring-uleam-red"
                    />
                    <span>{option.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-between pt-4 border-t">
              <button type="button" onClick={() => setIndex(index - 1)} disabled={index === 0} className="px-4 py-2 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg disabled:opacity-50">
                Anterior
              </button>
              <button type="button" onClick={goNext} className="px-4 py-2 bg-uleam-red text-white text-xs font-bold rounded-lg">
                {index === total - 1 ? 'Finalizar' : 'Siguiente'}
              </button>
            </div>
          </div>
        )}

        {step === 'results' && result && (
          <div className="text-center space-y-4">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto text-2xl ${result.passed ? 'bg-green-100 text-green-600' : 'bg-red-100 text-uleam-red'}`}>
              <i className={`fa-solid ${result.passed ? 'fa-circle-check' : 'fa-circle-xmark'}`}></i>
            </div>
            <h3 id="quiz-title" className="text-xl font-bold text-gray-800">Evaluación Terminada</h3>
            <div className="bg-gray-50 p-4 rounded-lg border text-sm space-y-1.5">
              <p className="text-gray-600">Calificación obtenida en este intento:</p>
              <p className="text-3xl font-extrabold text-uleam-red">
                {result.score}/{result.total} ({result.percentage}%)
              </p>
              <p className={`text-xs font-bold uppercase tracking-wider pt-1 ${result.passed ? 'text-uleam-green' : 'text-uleam-red'}`}>
                {result.passed ? 'Aprobado (≥ 70%)' : 'No aprobado (se requiere al menos 70%)'}
              </p>
              {displayBest && (
                <p className="text-xs text-gray-600 pt-2 border-t mt-2">
                  <strong>Calificación más alta:</strong> {displayBest.score}/{displayBest.total} ({displayBest.percentage}%)
                </p>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={restartAttempt} className="px-5 py-2 border border-uleam-red text-uleam-red hover:bg-red-50 text-xs font-bold rounded-lg">
                <i className="fa-solid fa-rotate-right mr-1"></i> Intentar de nuevo
              </button>
              <button type="button" onClick={onClose} className="px-6 py-2 bg-uleam-red hover:bg-uleam-redHover text-white text-xs font-bold rounded-lg shadow">
                Aceptar y Continuar
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
