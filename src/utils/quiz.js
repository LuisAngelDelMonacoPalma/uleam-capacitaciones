export const MIN_QUIZ_QUESTIONS = 5;
export const MAX_QUIZ_QUESTIONS = 20;
export const MAX_QUIZ_OPTIONS = 10;
export const MIN_QUIZ_DURATION_MINUTES = 1;
export const MAX_QUIZ_DURATION_MINUTES = 120;
export const DEFAULT_QUIZ_DURATION_MINUTES = 15;
export const QUIZ_PASS_RATIO = 0.7;

export function normalizeName(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function validateQuizDuration(minutes) {
  if (minutes === '' || minutes === null || minutes === undefined) {
    return 'Ingresa el tiempo de duración del cuestionario en minutos.';
  }
  const num = Number(minutes);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return 'La duración debe ser un número entero de minutos.';
  }
  if (num < MIN_QUIZ_DURATION_MINUTES) {
    return `La duración mínima del cuestionario es de ${MIN_QUIZ_DURATION_MINUTES} minuto.`;
  }
  if (num > MAX_QUIZ_DURATION_MINUTES) {
    return `La duración máxima permitida es de ${MAX_QUIZ_DURATION_MINUTES} minutos (2 horas).`;
  }
  return '';
}

export function formatQuizDuration(minutes) {
  const mins = Number(minutes);
  const safe = Number.isFinite(mins) && mins > 0 ? Math.round(mins) : DEFAULT_QUIZ_DURATION_MINUTES;
  if (safe < 60) {
    return `${safe} min`;
  }
  const hours = Math.floor(safe / 60);
  const rem = safe % 60;
  if (rem === 0) {
    return `${hours} h (${safe} min)`;
  }
  return `${hours} h ${rem} min`;
}

export function validateQuizQuestions(questions = []) {
  if (!Array.isArray(questions) || questions.length < MIN_QUIZ_QUESTIONS) {
    return `El cuestionario debe tener al menos ${MIN_QUIZ_QUESTIONS} preguntas.`;
  }
  if (questions.length > MAX_QUIZ_QUESTIONS) {
    return `El cuestionario no puede tener más de ${MAX_QUIZ_QUESTIONS} preguntas.`;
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

    const seenOptions = new Set();
    for (const opt of options) {
      const normOpt = normalizeName(opt.text);
      if (seenOptions.has(normOpt)) {
        return `La pregunta ${num} tiene respuestas repetidas. Cada opción debe ser diferente.`;
      }
      seenOptions.add(normOpt);
    }

    const correctCount = options.filter((opt) => Boolean(opt?.isCorrect)).length;
    if (q.allowMultiple) {
      if (options.length < 3) {
        return `La pregunta ${num} es de selección múltiple y debe tener al menos 3 opciones.`;
      }
      if (correctCount < 2) {
        return `La pregunta ${num} es de selección múltiple; marca al menos 2 respuestas correctas.`;
      }
      if (correctCount >= options.length) {
        return `La pregunta ${num} tiene varias respuestas; no puedes marcar todas las opciones como correctas.`;
      }
    } else {
      if (correctCount === 0) {
        return `Selecciona una respuesta correcta en la pregunta ${num}.`;
      }
      if (correctCount > 1) {
        return `La pregunta ${num} es de una sola respuesta; marca únicamente una opción correcta.`;
      }
    }
  }

  return '';
}

export function gradeQuiz(questions = [], userAnswers = {}) {
  const total = questions.length;
  if (total === 0) {
    return { score: 0, total: 0, percentage: 0, passed: false };
  }

  let rawScore = 0;
  questions.forEach((question, index) => {
    const key = question.id ?? index;
    const raw = Array.isArray(userAnswers) ? userAnswers[index] : userAnswers[key];
    const selectedIds = new Set(Array.isArray(raw) ? raw : raw ? [raw] : []);
    const options = question.options ?? [];
    const correctIds = new Set(options.filter((opt) => Boolean(opt.isCorrect)).map((opt) => opt.id));

    if (selectedIds.size === 0 || correctIds.size === 0) return;

    if (question.allowMultiple) {
      const correctSelected = [...selectedIds].filter((id) => correctIds.has(id)).length;
      const wrongSelected = [...selectedIds].filter((id) => !correctIds.has(id)).length;
      const wrongTotal = options.length - correctIds.size;
      const correctFraction = correctSelected / correctIds.size;
      const wrongPenalty = wrongTotal > 0 ? wrongSelected / wrongTotal : 0;
      rawScore += Math.max(0, correctFraction - wrongPenalty);
    } else if (selectedIds.size === correctIds.size && [...correctIds].every((id) => selectedIds.has(id))) {
      rawScore += 1;
    }
  });

  const score = Math.round(rawScore * 100) / 100;
  const percentage = Math.round((rawScore / total) * 100);
  const passed = Math.round((rawScore / total) * 10000) / 10000 >= QUIZ_PASS_RATIO;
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
