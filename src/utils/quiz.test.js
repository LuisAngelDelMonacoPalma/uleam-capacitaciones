import { describe, expect, it } from 'vitest';
import {
  formatQuizDuration,
  getBestQuizResult,
  gradeQuiz,
  MAX_QUIZ_OPTIONS,
  MAX_QUIZ_QUESTIONS,
  normalizeName,
  pickBetterQuizScore,
  validateQuizDuration,
  validateQuizQuestions,
} from './quiz';

const makeQuestion = (id, allowMultiple = false, correctIds = ['a']) => ({
  id,
  prompt: `Pregunta ${id}`,
  allowMultiple,
  options: [
    { id: 'a', text: 'Opción A', isCorrect: correctIds.includes('a') },
    { id: 'b', text: 'Opción B', isCorrect: correctIds.includes('b') },
    { id: 'c', text: 'Opción C', isCorrect: correctIds.includes('c') },
  ],
});

describe('normalizeName', () => {
  it('normaliza mayúsculas y espacios extras', () => {
    expect(normalizeName('  Módulo   1  ')).toBe('módulo 1');
    expect(normalizeName('Python Básico')).toBe(normalizeName('python   básico'));
  });
});

describe('validateQuizDuration', () => {
  it('acepta entre 1 y 120 minutos y rechaza valores fuera de rango o no enteros', () => {
    expect(validateQuizDuration(1)).toBe('');
    expect(validateQuizDuration(45)).toBe('');
    expect(validateQuizDuration(120)).toBe('');
    expect(validateQuizDuration(0)).toBeTruthy();
    expect(validateQuizDuration(121)).toBeTruthy();
    expect(validateQuizDuration(15.5)).toBeTruthy();
    expect(validateQuizDuration('')).toBeTruthy();
  });

  it('formatea duraciones en minutos y horas', () => {
    expect(formatQuizDuration(15)).toBe('15 min');
    expect(formatQuizDuration(60)).toBe('1 h (60 min)');
    expect(formatQuizDuration(90)).toBe('1 h 30 min');
    expect(formatQuizDuration(120)).toBe('2 h (120 min)');
  });
});

describe('validateQuizQuestions', () => {
  it('exige mínimo 5 y máximo 20 preguntas completas', () => {
    const four = [1, 2, 3, 4].map((n) => makeQuestion(`q${n}`));
    expect(validateQuizQuestions(four)).toBeTruthy();

    const five = [1, 2, 3, 4, 5].map((n) => makeQuestion(`q${n}`));
    expect(validateQuizQuestions(five)).toBe('');

    const twenty = Array.from({ length: MAX_QUIZ_QUESTIONS }, (_, n) => makeQuestion(`q${n + 1}`));
    expect(validateQuizQuestions(twenty)).toBe('');

    const twentyOne = Array.from({ length: MAX_QUIZ_QUESTIONS + 1 }, (_, n) => makeQuestion(`q${n + 1}`));
    expect(validateQuizQuestions(twentyOne)).toBeTruthy();
  });

  it('limita cada pregunta a máximo 10 respuestas', () => {
    const five = [1, 2, 3, 4, 5].map((n) => makeQuestion(`q${n}`));
    const tenOptions = Array.from({ length: MAX_QUIZ_OPTIONS }, (_, idx) => ({
      id: `o${idx}`,
      text: `Opción ${idx + 1}`,
      isCorrect: idx === 0,
    }));
    five[0] = { ...five[0], options: tenOptions };
    expect(validateQuizQuestions(five)).toBe('');

    five[0] = {
      ...five[0],
      options: [...tenOptions, { id: 'o11', text: 'Opción 11', isCorrect: false }],
    };
    expect(validateQuizQuestions(five)).toBeTruthy();
  });

  it('exige mínimo 2 respuestas correctas en selección múltiple y rechaza opciones repetidas', () => {
    const five = [1, 2, 3, 4, 5].map((n) => makeQuestion(`q${n}`));
    five[0] = makeQuestion('q1', true, ['a']); // solo 1 correcta en selección múltiple
    expect(validateQuizQuestions(five)).toBeTruthy();

    five[0] = makeQuestion('q1', true, ['a', 'c']); // 2 correctas de 3 opciones
    expect(validateQuizQuestions(five)).toBe('');

    five[1] = {
      id: 'q2',
      prompt: 'Pregunta con repetidas',
      allowMultiple: false,
      options: [
        { id: 'a', text: '  Python  ', isCorrect: true },
        { id: 'b', text: 'python', isCorrect: false },
      ],
    };
    expect(validateQuizQuestions(five)).toBeTruthy();
  });

  it('rechaza preguntas sin enunciado, sin opciones o sin respuesta correcta', () => {
    const five = [1, 2, 3, 4, 5].map((n) => makeQuestion(`q${n}`));
    five[2] = { ...five[2], prompt: '   ' };
    expect(validateQuizQuestions(five)).toBeTruthy();

    five[2] = makeQuestion('q3', false, []);
    expect(validateQuizQuestions(five)).toBeTruthy();
  });
});

describe('gradeQuiz', () => {
  it('asigna puntaje parcial en preguntas de selección múltiple sin anular aciertos parciales', () => {
    const questions = [
      makeQuestion('q1', false, ['a']),
      makeQuestion('q2', false, ['b']),
      makeQuestion('q3', true, ['a', 'c']),
      makeQuestion('q4', false, ['a']),
      makeQuestion('q5', false, ['b']),
    ];

    // q1=1, q2=1, q3=0.5 (1 de 2 correctas), q4=1, q5=0 -> 3.5/5 = 70% (aprueba)
    const partialPass = gradeQuiz(questions, {
      q1: ['a'],
      q2: ['b'],
      q3: ['a'],
      q4: ['a'],
      q5: ['a'],
    });
    expect(partialPass).toEqual({ score: 3.5, total: 5, percentage: 70, passed: true });

    // Si marca todas las opciones en q3 (incluyendo incorrectas), no obtiene puntos por esa pregunta
    const selectAllFail = gradeQuiz(questions, {
      q1: ['a'],
      q2: ['b'],
      q3: ['a', 'b', 'c'],
      q4: ['a'],
      q5: ['a'],
    });
    expect(selectAllFail).toEqual({ score: 3, total: 5, percentage: 60, passed: false });

    // 4/5 = 80% -> aprueba (>= 70%)
    const fullPass = gradeQuiz(questions, {
      q1: ['a'],
      q2: ['b'],
      q3: ['a', 'c'],
      q4: ['a'],
      q5: ['a'],
    });
    expect(fullPass).toEqual({ score: 4, total: 5, percentage: 80, passed: true });
  });
});

describe('mejor calificación', () => {
  it('conserva siempre el porcentaje/puntaje más alto', () => {
    const first = pickBetterQuizScore(undefined, { score: 4, total: 5, percentage: 80 });
    expect(first).toEqual({ score: 4, total: 5, percentage: 80 });

    const lowerAttempt = pickBetterQuizScore(first, { score: 2, total: 5, percentage: 40 });
    expect(lowerAttempt).toEqual({ score: 4, total: 5, percentage: 80 });

    const perfectAttempt = pickBetterQuizScore(lowerAttempt, { score: 5, total: 5, percentage: 100 });
    expect(perfectAttempt).toEqual({ score: 5, total: 5, percentage: 100 });

    expect(getBestQuizResult({ item1: perfectAttempt }, 'item1')).toEqual({
      score: 5,
      total: 5,
      percentage: 100,
      passed: true,
    });
  });
});
