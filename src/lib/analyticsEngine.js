import { formatCorrectAnswer, formatScore } from './gateScoring.js';
import { adaptQuestionForScoring } from './scoringAdapter.js';
import subjectOverlay from '../data/subject-overlay.json';

const OVERLAY_MAP = subjectOverlay?.classifications || {};

export const SUBJECT_LABELS = {
  aptitude: 'General Aptitude',
  'eng-math': 'Engineering Mathematics',
  'digital-logic': 'Digital Logic',
  coa: 'Computer Org. & Architecture',
  pds: 'Programming & Data Structures',
  algorithms: 'Algorithms',
  toc: 'Theory of Computation',
  'compiler-design': 'Compiler Design',
  os: 'Operating Systems',
  dbms: 'DBMS',
  cn: 'Computer Networks',
  unclassified: 'Unclassified / Ambiguous',
};

export function getSubjectBucket(result) {
  if (result?.subjectVerified === true && result.subjectId && result.subjectId !== 'unknown') {
    return result.subjectId;
  }
  const qId = result?.questionId || result?.id;
  if (qId && OVERLAY_MAP[qId]?.subjectId) {
    return OVERLAY_MAP[qId].subjectId;
  }
  return 'unclassified';
}

export function getSubjectLabel(subjectId) {
  return SUBJECT_LABELS[subjectId] || subjectId;
}

function createAccumulator(key, label) {
  return {
    key,
    label,
    totalQuestions: 0,
    nonMtaQuestions: 0,
    mtaCount: 0,
    mtaMarks: 0,
    availableMarks: 0,
    earnedMarks: 0,
    positiveMarks: 0,
    negativeMarks: 0,
    correct: 0,
    incorrect: 0,
    unattempted: 0,
    attemptedNonMta: 0,
    marksMissedIncorrect: 0,
    marksUnattempted: 0,
    timeMs: 0,
  };
}

function addResultToBucket(acc, r) {
  acc.totalQuestions += 1;
  acc.availableMarks += r.marks;
  acc.earnedMarks += r.scoreAwarded;
  if (typeof r.timeSpentMs === 'number' && r.timeSpentMs > 0) {
    acc.timeMs += r.timeSpentMs;
  }

  if (r.status === 'mta') {
    acc.mtaCount += 1;
    acc.mtaMarks += r.scoreAwarded;
    acc.positiveMarks += r.scoreAwarded;
    return;
  }

  acc.nonMtaQuestions += 1;
  if (r.status === 'correct') {
    acc.correct += 1;
    acc.attemptedNonMta += 1;
    acc.positiveMarks += r.scoreAwarded;
  } else if (r.status === 'incorrect') {
    acc.incorrect += 1;
    acc.attemptedNonMta += 1;
    acc.negativeMarks += Math.abs(r.scoreAwarded);
    acc.marksMissedIncorrect += r.marks;
  } else {
    acc.unattempted += 1;
    acc.marksUnattempted += r.marks;
  }
}

function finalizeBucket(acc) {
  const accuracyPct =
    acc.attemptedNonMta > 0
      ? Number(((acc.correct / acc.attemptedNonMta) * 100).toFixed(1))
      : null;
  const attemptRatePct =
    acc.nonMtaQuestions > 0
      ? Number(((acc.attemptedNonMta / acc.nonMtaQuestions) * 100).toFixed(1))
      : null;
  const scorePct =
    acc.availableMarks > 0
      ? Number(((acc.earnedMarks / acc.availableMarks) * 100).toFixed(1))
      : 0;

  return {
    ...acc,
    availableMarks: Number(acc.availableMarks.toFixed(6)),
    earnedMarks: Number(acc.earnedMarks.toFixed(6)),
    positiveMarks: Number(acc.positiveMarks.toFixed(6)),
    negativeMarks: Number(acc.negativeMarks.toFixed(6)),
    marksMissedIncorrect: Number(acc.marksMissedIncorrect.toFixed(6)),
    marksUnattempted: Number(acc.marksUnattempted.toFixed(6)),
    accuracyPct,
    attemptRatePct,
    scorePct,
    timeSeconds: Math.round(acc.timeMs / 1000),
    avgTimeSeconds: acc.totalQuestions > 0 ? Math.round(acc.timeMs / 1000 / acc.totalQuestions) : 0,
  };
}

/**
 * Compute comprehensive, strictly reconciled post-exam analytics.
 * Single source of truth: submission.questionResults (already scored by gateScoring.js).
 */
export function computeAnalytics(submission, paper = null) {
  if (!submission || !Array.isArray(submission.questionResults)) return null;

  const overallAcc = createAccumulator('overall', 'Overall');
  const subjectMap = new Map();
  const sectionMap = {
    GA: createAccumulator('GA', 'General Aptitude (GA)'),
    CS: createAccumulator('CS', 'Computer Science (CS)'),
  };
  const typeMap = {
    MCQ: createAccumulator('MCQ', 'MCQ'),
    MSQ: createAccumulator('MSQ', 'MSQ'),
    NAT: createAccumulator('NAT', 'NAT'),
  };
  const markMap = {
    1: createAccumulator('1', '1-Mark Questions'),
    2: createAccumulator('2', '2-Mark Questions'),
  };

  let verifiedCount = 0;
  let unclassifiedCount = 0;
  let timeCorrectMs = 0;
  let timeIncorrectMs = 0;
  let timeUnattemptedMs = 0;
  let timeAttemptedMs = 0;
  let totalTrackedMs = 0;
  let attemptedWithTime = 0;

  const hasTimingData = Boolean(
    submission.hasTimingData &&
      submission.questionResults.some((r) => typeof r.timeSpentMs === 'number' && r.timeSpentMs > 0)
  );

  for (const r of submission.questionResults) {
    addResultToBucket(overallAcc, r);

    const secKey = String(r.section || '').toUpperCase() === 'GA' ? 'GA' : 'CS';
    addResultToBucket(sectionMap[secKey], r);

    if (typeMap[r.type]) addResultToBucket(typeMap[r.type], r);
    if (markMap[r.marks]) addResultToBucket(markMap[r.marks], r);

    const subjKey = getSubjectBucket(r);
    if (subjKey === 'unclassified') unclassifiedCount += 1;
    else verifiedCount += 1;

    if (!subjectMap.has(subjKey)) {
      subjectMap.set(subjKey, createAccumulator(subjKey, getSubjectLabel(subjKey)));
    }
    addResultToBucket(subjectMap.get(subjKey), r);

    if (hasTimingData && typeof r.timeSpentMs === 'number' && r.timeSpentMs >= 0) {
      totalTrackedMs += r.timeSpentMs;
      if (r.status === 'correct') {
        timeCorrectMs += r.timeSpentMs;
        timeAttemptedMs += r.timeSpentMs;
        attemptedWithTime += 1;
      } else if (r.status === 'incorrect') {
        timeIncorrectMs += r.timeSpentMs;
        timeAttemptedMs += r.timeSpentMs;
        attemptedWithTime += 1;
      } else if (r.status === 'unattempted') {
        timeUnattemptedMs += r.timeSpentMs;
      }
    }
  }

  const overall = finalizeBucket(overallAcc);
  const subjects = [...subjectMap.values()]
    .map(finalizeBucket)
    .sort((a, b) => {
      if (a.key === 'unclassified') return 1;
      if (b.key === 'unclassified') return -1;
      return b.availableMarks - a.availableMarks;
    });

  // Strong / weak subjects strictly among verified subjects with >= 2 graded attempts
  const eligibleSubjects = subjects.filter(
    (s) => s.key !== 'unclassified' && s.attemptedNonMta >= 2 && s.accuracyPct !== null
  );
  const strongSubjects = eligibleSubjects
    .filter((s) => s.accuracyPct >= 70)
    .sort((a, b) => b.accuracyPct - a.accuracyPct);
  const weakSubjects = eligibleSubjects
    .filter((s) => s.accuracyPct < 50)
    .sort((a, b) => a.accuracyPct - b.accuracyPct);

  // Reconciliation check against official engine summary
  const computedTotal = Number((overall.positiveMarks - overall.negativeMarks).toFixed(6));
  const summaryTotal = Number((submission.scoreSummary?.totalScore ?? computedTotal).toFixed(6));
  const reconciles = Math.abs(computedTotal - summaryTotal) < 0.001;

  // Time analysis (null-safe, never fabricated)
  const timeAnalysis = hasTimingData
    ? {
        available: true,
        totalTrackedSeconds: Math.round(totalTrackedMs / 1000),
        avgPerAttemptedSeconds:
          attemptedWithTime > 0 ? Math.round(timeAttemptedMs / 1000 / attemptedWithTime) : 0,
        byOutcome: {
          correctSeconds: Math.round(timeCorrectMs / 1000),
          incorrectSeconds: Math.round(timeIncorrectMs / 1000),
          unattemptedSeconds: Math.round(timeUnattemptedMs / 1000),
        },
        bySubject: subjects
          .filter((s) => s.timeSeconds > 0)
          .map((s) => ({
            key: s.key,
            label: s.label,
            timeSeconds: s.timeSeconds,
            avgSeconds: s.avgTimeSeconds,
            sharePct: totalTrackedMs > 0 ? Number(((s.timeMs / totalTrackedMs) * 100).toFixed(1)) : 0,
          }))
          .sort((a, b) => b.timeSeconds - a.timeSeconds),
        slowestQuestions: [...submission.questionResults]
          .filter((r) => typeof r.timeSpentMs === 'number' && r.timeSpentMs > 0)
          .sort((a, b) => b.timeSpentMs - a.timeSpentMs)
          .slice(0, 8)
          .map((r) => ({
            questionId: r.questionId,
            officialNumber: r.officialNumber,
            section: r.section,
            type: r.type,
            marks: r.marks,
            status: r.status,
            scoreAwarded: r.scoreAwarded,
            timeSeconds: Math.round(r.timeSpentMs / 1000),
            subjectLabel: getSubjectLabel(getSubjectBucket(r)),
          })),
      }
    : {
        available: false,
        reason: 'Detailed per-question timing was not recorded for this older attempt.',
      };

  // Enrich question review list when paper JSON is loaded
  const paperMap = new Map();
  if (paper?.questions) {
    for (const q of paper.questions) {
      paperMap.set(q.id, q);
    }
  }

  const reviewItems = submission.questionResults.map((r) => {
    const rawQ = paperMap.get(r.questionId) || null;
    const adapted = rawQ ? adaptQuestionForScoring(rawQ) : null;
    const officialAnswerText = adapted ? formatCorrectAnswer(adapted) : null;
    return {
      ...r,
      subjectLabel: getSubjectLabel(getSubjectBucket(r)),
      question: rawQ,
      adaptedQuestion: adapted,
      officialAnswerText,
    };
  });

  return {
    overall: {
      ...overall,
      formattedScore: formatScore(overall.earnedMarks),
      reconciles,
      accuracyDenominator: overall.attemptedNonMta,
      attemptDenominator: overall.nonMtaQuestions,
      marksLostTotal: Number(
        (overall.negativeMarks + overall.marksMissedIncorrect + overall.marksUnattempted).toFixed(6)
      ),
      timeTakenSeconds: submission.timeTakenSeconds ?? 0,
    },
    subjectVerification: {
      verifiedCount,
      unclassifiedCount,
    },
    subjects,
    strongSubjects,
    weakSubjects,
    sections: [finalizeBucket(sectionMap.GA), finalizeBucket(sectionMap.CS)],
    types: [finalizeBucket(typeMap.MCQ), finalizeBucket(typeMap.MSQ), finalizeBucket(typeMap.NAT)],
    markValues: [finalizeBucket(markMap[1]), finalizeBucket(markMap[2])],
    timeAnalysis,
    reviewItems,
  };
}
