const BASE_PATH = '/local-data';

export async function fetchManifest() {
  const res = await fetch(`${BASE_PATH}/manifest.json`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to load exam manifest (HTTP ${res.status}). Ensure GATE-EXAM-DATA is available.`);
  }
  const data = await res.json();
  if (!data || !Array.isArray(data.papers)) {
    throw new Error('Invalid manifest format: missing papers array.');
  }
  return data;
}

export async function fetchPaper(paperMeta) {
  if (!paperMeta?.file) {
    throw new Error('Selected paper entry is missing its file path.');
  }
  const safeFile = paperMeta.file.replace(/^\/+/, '');
  const res = await fetch(`${BASE_PATH}/${safeFile}`, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Failed to load paper ${paperMeta.paperId} (HTTP ${res.status}).`);
  }
  const paper = await res.json();
  if (!paper || !Array.isArray(paper.questions) || paper.questions.length === 0) {
    throw new Error(`Paper ${paperMeta.paperId} contains no questions.`);
  }
  return paper;
}

export function getDiagramUrl(assetPath) {
  if (!assetPath || typeof assetPath !== 'string') return null;
  const clean = assetPath.replace(/^\/+/, '');
  return `${BASE_PATH}/${clean}`;
}

export function getSectionKey(question) {
  return String(question?.section || '').toUpperCase() === 'GA' ? 'GA' : 'CS';
}

export function getSectionLabel(sectionKey) {
  return sectionKey === 'GA' ? 'General Aptitude' : 'Computer Science';
}

export function formatPaperTitle(paperMeta) {
  if (!paperMeta) return 'GATE CSE';
  return `GATE ${paperMeta.year} — ${paperMeta.session}`;
}

export function hasValidResponse(question, response) {
  if (!question) return false;
  if (question.type === 'MSQ') {
    return Array.isArray(response) && response.length > 0;
  }
  if (question.type === 'MCQ') {
    return typeof response === 'string' && response.trim().length > 0;
  }
  if (question.type === 'NAT') {
    return response !== null && response !== undefined && String(response).trim().length > 0;
  }
  return false;
}

export function cleanOptionText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\n\s*Organizing Institute:.*$/is, '')
    .replace(/\n\s*Computer Science\s*&\s*Information Technology\s*\([^)]*\)\s*$/is, '')
    .replace(/\n\s*Page\s+\d+\s+of\s+\d+\s*$/is, '')
    .trim();
}

export function getQuestionStatus(state, question) {
  const qId = question?.id;
  if (!qId) return 'not_visited';
  const visited = Boolean(state?.visited?.[qId]);
  const marked = Boolean(state?.markedForReview?.[qId]);
  const answered = hasValidResponse(question, state?.responses?.[qId]);

  if (!visited && !answered && !marked) return 'not_visited';
  if (answered && marked) return 'answered_marked';
  if (marked) return 'marked';
  if (answered) return 'answered';
  return 'not_answered';
}

export function formatNegativeMarks(question) {
  const neg = typeof question?.negativeMarks === 'number' ? question.negativeMarks : 0;
  if (neg <= 0 || question?.type === 'MSQ' || question?.type === 'NAT') return '0';
  if (Math.abs(neg - 1 / 3) < 0.01) return '1/3';
  if (Math.abs(neg - 2 / 3) < 0.01) return '2/3';
  return Number(neg.toFixed(2)).toString();
}
