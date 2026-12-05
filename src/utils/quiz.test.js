import { describe, expect, it } from 'vitest';
import {
  getBestQuizResult,
  gradeQuiz,
  normalizeName,
  pickBetterQuizScore,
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

describe('validateQuizQuestions', () => {
  it('exige mínimo 5 preguntas completas', () => {
    const four = [1, 2, 3, 4].map((n) => makeQuestion(`q${n}`));
    expect(validateQuizQuestions(four)).toBeTruthy();

    const five = [1, 2, 3, 4, 5].map((n) => makeQuestion(`q${n}`));
    expect(validateQuizQuestions(five)).toBe('');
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
  it('exige 70% de respuestas correctas para aprobar y soporta selección múltiple', () => {
    const questions = [
      makeQuestion('q1', false, ['a']),
      makeQuestion('q2', false, ['b']),
      makeQuestion('q3', true, ['a', 'c']),
      makeQuestion('q4', false, ['a']),
      makeQuestion('q5', false, ['b']),
    ];

    // 3/5 = 60% -> no aprueba
    const fail = gradeQuiz(questions, {
      q1: ['a'],
      q2: ['b'],
      q3: ['a'], // incompleta en selección múltiple
      q4: ['a'],
      q5: ['a'],
    });
    expect(fail).toEqual({ score: 3, total: 5, percentage: 60, passed: false });

    // 4/5 = 80% -> aprueba (>= 70%)
    const pass = gradeQuiz(questions, {
      q1: ['a'],
      q2: ['b'],
      q3: ['a', 'c'],
      q4: ['a'],
      q5: ['a'],
    });
    expect(pass).toEqual({ score: 4, total: 5, percentage: 80, passed: true });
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
