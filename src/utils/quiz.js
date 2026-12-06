export const MIN_QUIZ_QUESTIONS = 5;
export const MAX_QUIZ_OPTIONS = 10;
export const QUIZ_PASS_RATIO = 0.7;

export function normalizeName(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function validateQuizQuestions(questions = []) {
  if (!Array.isArray(questions) || questions.length < MIN_QUIZ_QUESTIONS) {
    return `El cuestionario debe tener al menos ${MIN_QUIZ_QUESTIONS} preguntas.`;
  }

  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    const num = i + 1;
    if (!String(q?.prompt ?? '').trim()) {
      return `La pregunta ${num} no puede estar vacía.`;
    }
    const options = Array.isArray(q?.options) ? q.options : [];
    if (options.length < 2) {
      return `La pregunta ${num} debe tener al menos 2 opciones de respuesta.`;
    }
    if (options.length > MAX_QUIZ_OPTIONS) {
      return `La pregunta ${num} no puede tener más de ${MAX_QUIZ_OPTIONS} opciones de respuesta.`;
    }
    if (options.some((opt) => !String(opt?.text ?? '').trim())) {
      return `Todas las opciones de la pregunta ${num} deben tener texto.`;
    }
    const correctCount = options.filter((opt) => Boolean(opt?.isCorrect)).length;
    if (correctCount === 0) {
      return `Selecciona al menos una respuesta correcta en la pregunta ${num}.`;
    }
    if (!q.allowMultiple && correctCount > 1) {
      return `La pregunta ${num} es de una sola respuesta; marca únicamente una opción correcta.`;
    }
    if (q.allowMultiple && correctCount >= options.length) {
      return `La pregunta ${num} tiene varias respuestas; no puedes marcar todas las opciones como correctas.`;
    }
  }

  return '';
}

export function gradeQuiz(questions = [], userAnswers = {}) {
  const total = questions.length;
  if (total === 0) {
    return { score: 0, total: 0, percentage: 0, passed: false };
  }

  let score = 0;
  questions.forEach((question, index) => {
    const key = question.id ?? index;
    const raw = Array.isArray(userAnswers) ? userAnswers[index] : userAnswers[key];
    const selectedIds = new Set(Array.isArray(raw) ? raw : raw ? [raw] : []);
    const correctIds = new Set(
      (question.options ?? []).filter((opt) => Boolean(opt.isCorrect)).map((opt) => opt.id),
    );

    if (selectedIds.size > 0 && selectedIds.size === correctIds.size) {
      const allMatch = [...correctIds].every((id) => selectedIds.has(id));
      if (allMatch) score += 1;
    }
  });

  const percentage = Math.round((score / total) * 100);
  const passed = score / total >= QUIZ_PASS_RATIO;
  return { score, total, percentage, passed };
}

export function getBestQuizResult(scoresObj, itemId, fallbackTotal = 0) {
  const entry = scoresObj?.[itemId];
  if (entry == null) return null;

  if (typeof entry === 'number') {
    const total = fallbackTotal > 0 ? fallbackTotal : entry;
    const percentage = total > 0 ? Math.round((entry / total) * 100) : 0;
    return {
      score: entry,
      total,
      percentage,
      passed: total > 0 && entry / total >= QUIZ_PASS_RATIO,
    };
  }

  if (typeof entry === 'object') {
    const score = Number(entry.score ?? 0);
    const total = Number(entry.total ?? fallbackTotal ?? 0);
    const percentage =
      typeof entry.percentage === 'number'
        ? entry.percentage
        : total > 0
          ? Math.round((score / total) * 100)
          : 0;
    return {
      score,
      total,
      percentage,
      passed: total > 0 ? score / total >= QUIZ_PASS_RATIO : percentage >= QUIZ_PASS_RATIO * 100,
    };
  }

  return null;
}

export function pickBetterQuizScore(existingEntry, nextResult) {
  const prevPct =
    existingEntry == null
      ? -1
      : typeof existingEntry === 'number'
        ? nextResult.total > 0
          ? Math.round((existingEntry / nextResult.total) * 100)
          : existingEntry
        : Number(existingEntry.percentage ?? 0);

  if (nextResult.percentage > prevPct) {
    return {
      score: nextResult.score,
      total: nextResult.total,
      percentage: nextResult.percentage,
    };
  }

  if (
    nextResult.percentage === prevPct &&
    typeof existingEntry === 'object' &&
    nextResult.score > Number(existingEntry.score ?? 0)
  ) {
    return {
      score: nextResult.score,
      total: nextResult.total,
      percentage: nextResult.percentage,
    };
  }

  return typeof existingEntry === 'object'
    ? existingEntry
    : {
        score: existingEntry,
        total: nextResult.total,
        percentage: prevPct,
      };
}
