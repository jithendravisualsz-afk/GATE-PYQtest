import { evaluatePaperResponses, formatScore } from './gateScoring.js';

/**
 * Adapt a question from GATE-EXAM-DATA schema v1.0.0 to the shape expected
 * by the reused historical scoring engine (gateScoring.js).
 */
export function adaptQuestionForScoring(question) {
  if (!question) return null;
  const answer = question.answer || {};
  const rule = question.scoringRule || {};
  return {
    ...question,
    marksToAll: Boolean(question.isMarksToAll || answer.isMarksToAll),
    answerRule: answer.answerRule || rule.answerRule || null,
    correctAnswer: answer.correctAnswer ?? null,
    minAnswer: answer.minAnswer ?? null,
    maxAnswer: answer.maxAnswer ?? null,
    tolerance: answer.tolerance ?? null,
    official: {
      officialNumber: question.officialNumber,
      section: question.section,
      negativeMarks: question.negativeMarks,
      officialKeyRaw: answer.officialKeyRaw,
      answerRule: answer.answerRule || rule.answerRule || null,
    },
    scoring: {
      negativeMarks: question.negativeMarks,
      era: rule.era,
      wrongPenalty: rule.wrongPenalty,
      partialCredit: rule.partialCredit,
    },
  };
}

/**
 * Produce a clean, analytics-ready submission result structure.
 * Only called AFTER final submission (never during the active exam).
 */
export function buildSubmissionResult({ paper, attempt, submittedAt, autoSubmitted }) {
  const adaptedQuestions = paper.questions.map(adaptQuestionForScoring);
  const responsesById = attempt?.responses || {};
  const summary = evaluatePaperResponses(adaptedQuestions, responsesById);
  const timings = attempt?.questionTimings || null;
  const hasTimingData = Boolean(
    attempt?.hasTimingData &&
      timings &&
      typeof timings === 'object' &&
      Object.values(timings).some((v) => typeof v === 'number' && v > 0)
  );

  const byId = summary.resultsById || {};
  let positiveMarks = 0;
  let negativeMarksTotal = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let mtaMarks = 0;
  let correctNonMtaCount = 0;

  const questionResults = paper.questions.map((q) => {
    const ev = byId[q.id] || {
      attempted: false,
      isCorrect: false,
      score: 0,
      maxMarks: q.marks,
      negativeMarks: q.negativeMarks || 0,
    };
    const rawResponse = responsesById[q.id];
    const hasResponse =
      q.type === 'MSQ'
        ? Array.isArray(rawResponse) && rawResponse.length > 0
        : rawResponse !== null && rawResponse !== undefined && String(rawResponse).trim().length > 0;

    if (ev.marksToAll) {
      positiveMarks += ev.score ?? 0;
      mtaMarks += ev.score ?? 0;
    } else if (!hasResponse) {
      unattemptedCount += 1;
    } else if (ev.isCorrect) {
      positiveMarks += ev.score ?? 0;
      correctNonMtaCount += 1;
    } else {
      incorrectCount += 1;
      negativeMarksTotal += Math.abs(ev.score ?? 0);
    }

    const qTimeMs =
      hasTimingData && typeof timings?.[q.id] === 'number' && timings[q.id] >= 0
        ? Math.round(timings[q.id])
        : null;

    return {
      questionId: q.id,
      officialNumber: q.officialNumber,
      section: q.section,
      type: q.type,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
      isMarksToAll: Boolean(q.isMarksToAll || q.answer?.isMarksToAll),
      subjectId: q.subjectId || null,
      subjectVerified: Boolean(q.subjectVerified),
      chapterId: q.chapterId || null,
      topicId: q.topicId || null,
      visited: Boolean(attempt?.visited?.[q.id]),
      markedForReview: Boolean(attempt?.markedForReview?.[q.id]),
      attempted: hasResponse,
      response: rawResponse ?? null,
      timeSpentMs: qTimeMs,
      status: ev.marksToAll
        ? 'mta'
        : !hasResponse
          ? 'unattempted'
          : ev.isCorrect
            ? 'correct'
            : 'incorrect',
      scoreAwarded: Number((ev.score ?? 0).toFixed(6)),
    };
  });

  const sections = { GA: { total: 0, attempted: 0, marked: 0 }, CS: { total: 0, attempted: 0, marked: 0 } };
  let answeredCount = 0;
  let markedCount = 0;
  let answeredAndMarkedCount = 0;
  let visitedCount = 0;

  for (const q of paper.questions) {
    const secKey = String(q.section || '').toUpperCase() === 'GA' ? 'GA' : 'CS';
    const isVisited = Boolean(attempt?.visited?.[q.id]);
    const isMarked = Boolean(attempt?.markedForReview?.[q.id]);
    const raw = responsesById[q.id];
    const isAnswered =
      q.type === 'MSQ'
        ? Array.isArray(raw) && raw.length > 0
        : raw !== null && raw !== undefined && String(raw).trim().length > 0;

    sections[secKey].total += 1;
    if (isAnswered) sections[secKey].attempted += 1;
    if (isMarked) sections[secKey].marked += 1;
    if (isVisited) visitedCount += 1;
    if (isAnswered && isMarked) answeredAndMarkedCount += 1;
    else if (isMarked) markedCount += 1;
    else if (isAnswered) answeredCount += 1;
  }

  const timeTakenSeconds = Math.max(
    0,
    Math.min(
      attempt.durationSeconds || 10800,
      Math.round((submittedAt - (attempt.startedAt || submittedAt)) / 1000)
    )
  );

  return {
    schemaVersion: '2.0.0',
    attemptId: attempt.attemptId,
    paperId: paper.paperId,
    year: paper.year,
    session: paper.session,
    startedAt: attempt.startedAt,
    deadlineAt: attempt.deadlineAt,
    submittedAt,
    autoSubmitted: Boolean(autoSubmitted),
    durationSeconds: attempt.durationSeconds || 10800,
    timeTakenSeconds,
    hasTimingData,
    responseSummary: {
      totalQuestions: paper.questions.length,
      answeredOnly: answeredCount,
      notAnswered: Math.max(0, visitedCount - answeredCount - markedCount - answeredAndMarkedCount),
      markedOnly: markedCount,
      answeredAndMarked: answeredAndMarkedCount,
      notVisited: Math.max(0, paper.questions.length - visitedCount),
      totalAttempted: answeredCount + answeredAndMarkedCount,
      sections,
    },
    scoreSummary: {
      totalScore: Number((summary.totalScore ?? 0).toFixed(6)),
      formattedScore: formatScore(summary.totalScore ?? 0),
      maxMarks: summary.maxMarks ?? paper.totalMarks ?? 100,
      positiveMarks: Number(positiveMarks.toFixed(6)),
      negativeMarks: Number(negativeMarksTotal.toFixed(6)),
      correctCount: correctNonMtaCount,
      incorrectCount,
      unattemptedCount,
      mtaCount: summary.marksToAllCount ?? 0,
      mtaMarks: Number(mtaMarks.toFixed(6)),
    },
    questionResults,
  };
}
