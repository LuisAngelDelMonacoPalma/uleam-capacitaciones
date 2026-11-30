import { useEffect, useRef, useState } from 'react';
import Modal from '../../components/Modal';
import { QUIZ_PASS_RATIO, QUIZ_QUESTIONS, QUIZ_TIME_SECONDS } from '../../data/seed';

const formatTime = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/* Evaluación con tiempo límite. Pasa por tres pantallas: introducción, preguntas y resultados.
   `onFinish(score, total)` se llama una sola vez, cuando termina el intento (por el botón o por tiempo). */
export default function QuizModal({ item, bestScore, onFinish, onClose }) {
  const [step, setStep] = useState('intro'); // 'intro' | 'questions' | 'results'
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState(() => QUIZ_QUESTIONS.map(() => null));
  const [timeLeft, setTimeLeft] = useState(QUIZ_TIME_SECONDS);
  const [result, setResult] = useState(null);
  const finished = useRef(false);

  const total = QUIZ_QUESTIONS.length;

  const finishAttempt = (finalAnswers) => {
    if (finished.current) return;
    finished.current = true;
    const score = QUIZ_QUESTIONS.reduce((sum, question, i) => sum + (finalAnswers[i] === question.answer ? 1 : 0), 0);
    setResult({ score, total });
    setStep('results');
    onFinish(score, total);
  };

  // Cuenta regresiva mientras se responden las preguntas
  useEffect(() => {
    if (step !== 'questions') return undefined;
    const timer = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (step === 'questions' && timeLeft <= 0) finishAttempt(answers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, step]);

  const question = QUIZ_QUESTIONS[index];
  const passed = result ? result.score / result.total >= QUIZ_PASS_RATIO : false;

  const goNext = () => {
    if (index === total - 1) finishAttempt(answers);
    else setIndex(index + 1);
  };

  return (
    <Modal labelledBy="quiz-title">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6 space-y-6 border border-gray-200">
        {step === 'intro' && (
          <div className="space-y-4 text-center">
            <h3 id="quiz-title" className="text-xl font-bold text-uleam-red">{item.title}</h3>
            <div className="bg-gray-50 p-4 rounded-lg border text-sm text-left space-y-2">
              <p><strong>Preguntas:</strong> {total}</p>
              <p><strong>Tiempo límite:</strong> {QUIZ_TIME_SECONDS / 60} minutos</p>
              <p><strong>Mejor calificación:</strong> {bestScore == null ? '—' : `${bestScore}/${total}`}</p>
            </div>
            <div className="flex justify-center gap-3">
              <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-xs font-bold">Cancelar</button>
              <button type="button" onClick={() => setStep('questions')} className="px-6 py-2 bg-uleam-red hover:bg-uleam-redHover text-white text-xs font-bold rounded-lg shadow">Comenzar intento</button>
            </div>
          </div>
        )}

        {step === 'questions' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b pb-3">
              <span className="text-xs font-bold text-gray-500">Pregunta {index + 1} de {total}</span>
              <span className="text-xs font-bold text-uleam-red bg-red-50 px-2.5 py-1 rounded-full border border-red-200">
                <i className="fa-regular fa-clock mr-1"></i> <span>{formatTime(Math.max(timeLeft, 0))}</span>
              </span>
            </div>
            <fieldset className="space-y-3">
              <legend id="quiz-title" className="font-bold text-base text-gray-800">{question.question}</legend>
              <div className="space-y-2">
                {question.options.map((option, optionIndex) => (
                  <label key={option} className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer text-xs font-medium text-gray-700">
                    <input
                      type="radio"
                      name="quiz-option"
                      checked={answers[index] === optionIndex}
                      onChange={() => setAnswers((prev) => prev.map((value, i) => (i === index ? optionIndex : value)))}
                      className="text-uleam-red focus:ring-uleam-red"
                    />
                    <span>{option}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex justify-between pt-4 border-t">
              <button type="button" onClick={() => setIndex(index - 1)} disabled={index === 0} className="px-4 py-2 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg disabled:opacity-50">Anterior</button>
              <button type="button" onClick={goNext} className="px-4 py-2 bg-uleam-red text-white text-xs font-bold rounded-lg">{index === total - 1 ? 'Finalizar' : 'Siguiente'}</button>
            </div>
          </div>
        )}

        {step === 'results' && result && (
          <div className="text-center space-y-4">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto text-2xl ${passed ? 'bg-green-100 text-green-600' : 'bg-red-100 text-uleam-red'}`}>
              <i className={`fa-solid ${passed ? 'fa-circle-check' : 'fa-circle-xmark'}`}></i>
            </div>
            <h3 id="quiz-title" className="text-xl font-bold text-gray-800">Evaluación Terminada</h3>
            <div className="bg-gray-50 p-4 rounded-lg border text-sm space-y-1">
              <p className="text-gray-600">Calificación obtenida:</p>
              <p className="text-3xl font-extrabold text-uleam-red">{result.score}/{result.total}</p>
              <p className={`text-xs font-bold uppercase tracking-wider pt-2 ${passed ? 'text-uleam-green' : 'text-uleam-red'}`}>{passed ? 'Aprobado' : 'No aprobado'}</p>
            </div>
            <button type="button" onClick={onClose} className="px-6 py-2 bg-uleam-red hover:bg-uleam-redHover text-white text-xs font-bold rounded-lg shadow">Aceptar y Continuar</button>
          </div>
        )}
      </div>
    </Modal>
  );
}
