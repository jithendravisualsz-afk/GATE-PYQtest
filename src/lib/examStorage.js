const ATTEMPT_PREFIX = 'gate_cbt_attempt_v1:';
const LEGACY_SUBMISSION_PREFIX = 'gate_cbt_submission_v1:';
const SUBMISSION_ITEM_PREFIX = 'gate_cbt_submission_item_v2:';
const HISTORY_KEY = 'gate_cbt_submissions_index_v1';

export const EXAM_DURATION_SECONDS = 180 * 60; // 180 minutes

let attemptSeq = 0;

function generateUniqueAttemptId(paperId, now) {
  attemptSeq += 1;
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${paperId}-${now}-${attemptSeq}-${rand}`;
}

export function createInitialAttempt(paper) {
  const now = Date.now();
  const firstQuestion = paper.questions[0];
  const initialVisited = firstQuestion ? { [firstQuestion.id]: true } : {};

  return {
    attemptId: generateUniqueAttemptId(paper.paperId, now),
    paperId: paper.paperId,
    year: paper.year,
    session: paper.session,
    status: 'in_progress', // 'in_progress' | 'submitted'
    startedAt: now,
    deadlineAt: now + EXAM_DURATION_SECONDS * 1000,
    durationSeconds: EXAM_DURATION_SECONDS,
    currentIndex: 0,
    activeSection: String(firstQuestion?.section || '').toUpperCase() === 'GA' ? 'GA' : 'CS',
    responses: {}, // { [questionId]: 'A' | ['A','C'] | '12.5' }
    visited: initialVisited, // { [questionId]: true }
    markedForReview: {}, // { [questionId]: true }
    questionTimings: {}, // { [questionId]: activeMilliseconds }
    hasTimingData: true,
    submittedAt: null,
    autoSubmitted: false,
    updatedAt: now,
  };
}

export function loadAttempt(paperId) {
  try {
    const raw = localStorage.getItem(`${ATTEMPT_PREFIX}${paperId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.paperId !== paperId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveAttempt(attempt) {
  if (!attempt?.paperId) return;
  try {
    const next = { ...attempt, updatedAt: Date.now() };
    localStorage.setItem(`${ATTEMPT_PREFIX}${attempt.paperId}`, JSON.stringify(next));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function clearAttempt(paperId) {
  try {
    localStorage.removeItem(`${ATTEMPT_PREFIX}${paperId}`);
  } catch {
    // Ignore
  }
}

function readHistoryIndex() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistoryIndex(entries) {
  try {
    // Deduplicate strictly by attemptId and sort newest first
    const seen = new Set();
    const clean = [];
    for (const entry of entries) {
      if (!entry?.attemptId || seen.has(entry.attemptId)) continue;
      seen.add(entry.attemptId);
      clean.push(entry);
    }
    clean.sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
    localStorage.setItem(HISTORY_KEY, JSON.stringify(clean.slice(0, 200)));
  } catch {
    // Ignore
  }
}

function buildHistorySummaryEntry(submission) {
  const ss = submission.scoreSummary || {};
  const rs = submission.responseSummary || {};
  const gradedAttempted = (ss.correctCount ?? 0) + (ss.incorrectCount ?? 0);
  const accuracyPct =
    gradedAttempted > 0
      ? Number((((ss.correctCount ?? 0) / gradedAttempted) * 100).toFixed(1))
      : null;

  return {
    attemptId: submission.attemptId,
    paperId: submission.paperId,
    year: submission.year,
    session: submission.session,
    submittedAt: submission.submittedAt,
    autoSubmitted: Boolean(submission.autoSubmitted),
    timeTakenSeconds: submission.timeTakenSeconds ?? 0,
    totalAttempted: rs.totalAttempted ?? 0,
    totalQuestions: rs.totalQuestions ?? 65,
    totalScore: Number((ss.totalScore ?? 0).toFixed(6)),
    formattedScore: ss.formattedScore ?? '0',
    maxMarks: ss.maxMarks ?? 100,
    correctCount: ss.correctCount ?? 0,
    incorrectCount: ss.incorrectCount ?? 0,
    unattemptedCount: ss.unattemptedCount ?? 0,
    mtaCount: ss.mtaCount ?? 0,
    accuracyPct,
    hasTimingData: Boolean(submission.hasTimingData),
  };
}

export function saveSubmission(submission) {
  if (!submission?.attemptId || !submission?.paperId) return false;
  try {
    const itemKey = `${SUBMISSION_ITEM_PREFIX}${submission.attemptId}`;
    // Prevent duplicate writes for the exact same attemptId
    if (localStorage.getItem(itemKey)) {
      return false;
    }

    localStorage.setItem(itemKey, JSON.stringify(submission));
    // Keep legacy latest pointer updated for backward compatibility
    localStorage.setItem(`${LEGACY_SUBMISSION_PREFIX}${submission.paperId}`, JSON.stringify(submission));

    const index = readHistoryIndex();
    index.unshift(buildHistorySummaryEntry(submission));
    writeHistoryIndex(index);
    return true;
  } catch {
    return false;
  }
}

export function loadSubmissionById(attemptId) {
  if (!attemptId) return null;
  try {
    const raw = localStorage.getItem(`${SUBMISSION_ITEM_PREFIX}${attemptId}`);
    if (raw) return JSON.parse(raw);

    // Fallback: check legacy per-paper keys
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LEGACY_SUBMISSION_PREFIX)) {
        const parsed = JSON.parse(localStorage.getItem(k) || 'null');
        if (parsed?.attemptId === attemptId) return parsed;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function loadSubmission(paperId) {
  // Returns the most recent submission for a paper
  const history = getHistoryEntries().filter((h) => h.paperId === paperId);
  if (history.length > 0) {
    const loaded = loadSubmissionById(history[0].attemptId);
    if (loaded) return loaded;
  }
  try {
    const raw = localStorage.getItem(`${LEGACY_SUBMISSION_PREFIX}${paperId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getHistoryEntries() {
  const index = readHistoryIndex();
  const seen = new Set(index.map((e) => e.attemptId));
  let mutated = false;

  // Migrate any legacy per-paper submissions that aren't in the new item store/index
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(LEGACY_SUBMISSION_PREFIX)) continue;
      const parsed = JSON.parse(localStorage.getItem(k) || 'null');
      if (parsed?.attemptId && !seen.has(parsed.attemptId)) {
        seen.add(parsed.attemptId);
        index.push(buildHistorySummaryEntry(parsed));
        if (!localStorage.getItem(`${SUBMISSION_ITEM_PREFIX}${parsed.attemptId}`)) {
          localStorage.setItem(`${SUBMISSION_ITEM_PREFIX}${parsed.attemptId}`, JSON.stringify(parsed));
        }
        mutated = true;
      }
    }
  } catch {
    // Ignore storage read errors
  }

  if (mutated) {
    writeHistoryIndex(index);
  }

  return index.sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
}

export function deleteSubmission(attemptId) {
  if (!attemptId) return;
  try {
    localStorage.removeItem(`${SUBMISSION_ITEM_PREFIX}${attemptId}`);
    const nextIndex = readHistoryIndex().filter((e) => e.attemptId !== attemptId);
    writeHistoryIndex(nextIndex);

    // Clean legacy pointer if it referenced this attempt
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(LEGACY_SUBMISSION_PREFIX)) continue;
      const parsed = JSON.parse(localStorage.getItem(k) || 'null');
      if (parsed?.attemptId === attemptId) {
        const replacement = nextIndex.find((e) => e.paperId === parsed.paperId);
        if (replacement) {
          const repData = loadSubmissionById(replacement.attemptId);
          if (repData) localStorage.setItem(k, JSON.stringify(repData));
          else localStorage.removeItem(k);
        } else {
          localStorage.removeItem(k);
        }
      }
    }
  } catch {
    // Ignore
  }
}

export function getAllPaperStatuses(papers = []) {
  const history = getHistoryEntries();
  const countByPaper = {};
  const latestByPaper = {};
  for (const h of history) {
    countByPaper[h.paperId] = (countByPaper[h.paperId] || 0) + 1;
    if (!latestByPaper[h.paperId]) latestByPaper[h.paperId] = h;
  }

  const map = {};
  for (const p of papers) {
    const attempt = loadAttempt(p.paperId);
    map[p.paperId] = {
      attempt,
      latestSubmission: latestByPaper[p.paperId] || null,
      attemptCount: countByPaper[p.paperId] || 0,
      canResume: Boolean(attempt && attempt.status === 'in_progress'),
      hasSubmitted: Boolean(countByPaper[p.paperId] > 0),
    };
  }
  return map;
}

export function formatRemainingTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationCompact(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '—';
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return remS > 0 ? `${m}m ${remS}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
}
