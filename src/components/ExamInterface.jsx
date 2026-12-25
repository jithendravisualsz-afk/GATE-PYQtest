import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import MathContent from './MathContent.jsx';
import CountdownTimer from './CountdownTimer.jsx';
import {
  cleanOptionText,
  formatNegativeMarks,
  formatPaperTitle,
  getDiagramUrl,
  getQuestionStatus,
  getSectionKey,
  getSectionLabel,
  hasValidResponse,
} from '../lib/dataLoader.js';
import { formatRemainingTime } from '../lib/examStorage.js';

const ScientificCalculator = lazy(() => import('./ScientificCalculator.jsx'));

const STATUS_CLASS = {
  not_visited: 'cbt-not-visited',
  not_answered: 'cbt-not-answered',
  answered: 'cbt-answered',
  marked: 'cbt-marked',
  answered_marked: 'cbt-answered-marked',
};

const NAT_KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '-'];

export default function ExamInterface({
  paper,
  attempt,
  isSubmitting,
  onUpdateAttempt,
  onSubmitExam,
  onExitToHome,
}) {
  const [showCalc, setShowCalc] = useState(false);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showDiagramZoom, setShowDiagramZoom] = useState(false);
  const [diagramError, setDiagramError] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(true);
  const [draftResponse, setDraftResponse] = useState(null);
  const visitStartRef = useRef(Date.now());
  const timingsRef = useRef(attempt.questionTimings || {});

  const questions = paper.questions || [];
  const currentIndex = Math.max(0, Math.min(questions.length - 1, attempt.currentIndex || 0));
  const currentQuestion = questions[currentIndex];
  const currentSection = getSectionKey(currentQuestion);

  // Sync draft when question changes and reset active visit timer
  useEffect(() => {
    const saved = attempt.responses?.[currentQuestion.id];
    if (currentQuestion.type === 'MSQ') {
      setDraftResponse(Array.isArray(saved) ? [...saved] : []);
    } else if (saved !== undefined && saved !== null) {
      setDraftResponse(String(saved));
    } else {
      setDraftResponse('');
    }
    setDiagramError(false);
    setShowDiagramZoom(false);
    timingsRef.current = { ...(attempt.questionTimings || {}) };
    visitStartRef.current = Date.now();
  }, [currentQuestion.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Flush active time when tab visibility changes (so background idle time isn't counted)
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        const elapsed = Math.max(0, Date.now() - visitStartRef.current);
        if (elapsed > 0) {
          const nextTimings = {
            ...timingsRef.current,
            [currentQuestion.id]: (timingsRef.current[currentQuestion.id] || 0) + elapsed,
          };
          timingsRef.current = nextTimings;
          visitStartRef.current = Date.now();
          onUpdateAttempt({ ...attempt, questionTimings: nextTimings, hasTimingData: true });
        }
      } else {
        visitStartRef.current = Date.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [attempt, currentQuestion.id, onUpdateAttempt]);

  const flushCurrentTiming = () => {
    const now = Date.now();
    const elapsed = document.hidden ? 0 : Math.max(0, now - visitStartRef.current);
    const nextTimings = {
      ...(attempt.questionTimings || {}),
      ...timingsRef.current,
      [currentQuestion.id]:
        ((attempt.questionTimings?.[currentQuestion.id] ?? timingsRef.current[currentQuestion.id] ?? 0) + elapsed),
    };
    timingsRef.current = nextTimings;
    visitStartRef.current = now;
    return nextTimings;
  };

  const sectionGroups = useMemo(() => {
    const ga = [];
    const cs = [];
    questions.forEach((q, idx) => {
      const entry = { question: q, index: idx };
      if (getSectionKey(q) === 'GA') ga.push(entry);
      else cs.push(entry);
    });
    return { GA: ga, CS: cs };
  }, [questions]);

  const counts = useMemo(() => {
    const tally = {
      not_visited: 0,
      not_answered: 0,
      answered: 0,
      marked: 0,
      answered_marked: 0,
      GA_answered: 0,
      CS_answered: 0,
    };
    questions.forEach((q) => {
      const st = getQuestionStatus(attempt, q);
      tally[st] += 1;
      if (st === 'answered' || st === 'answered_marked') {
        tally[`${getSectionKey(q)}_answered`] += 1;
      }
    });
    return tally;
  }, [attempt, questions]);

  const persistCurrentAndGo = (nextIndex, { save = true, markReview = null } = {}) => {
    const qId = currentQuestion.id;
    const nextResponses = { ...(attempt.responses || {}) };
    const nextMarked = { ...(attempt.markedForReview || {}) };
    const nextVisited = { ...(attempt.visited || {}), [qId]: true };
    const nextTimings = flushCurrentTiming();

    if (save) {
      if (hasValidResponse(currentQuestion, draftResponse)) {
        nextResponses[qId] = currentQuestion.type === 'MSQ' ? [...draftResponse].sort() : String(draftResponse).trim();
      } else {
        delete nextResponses[qId];
      }
    }

    if (markReview === true) {
      nextMarked[qId] = true;
    } else if (markReview === false) {
      delete nextMarked[qId];
    }

    const boundedIndex = Math.max(0, Math.min(questions.length - 1, nextIndex));
    const targetQ = questions[boundedIndex];
    if (targetQ) {
      nextVisited[targetQ.id] = true;
    }

    onUpdateAttempt({
      ...attempt,
      currentIndex: boundedIndex,
      activeSection: targetQ ? getSectionKey(targetQ) : attempt.activeSection,
      responses: nextResponses,
      visited: nextVisited,
      markedForReview: nextMarked,
      questionTimings: nextTimings,
      hasTimingData: true,
    });
  };

  const handleSelectMcq = (optionId) => {
    setDraftResponse(optionId);
  };

  const handleToggleMsq = (optionId) => {
    setDraftResponse((prev) => {
      const arr = Array.isArray(prev) ? prev : [];
      return arr.includes(optionId) ? arr.filter((x) => x !== optionId) : [...arr, optionId].sort();
    });
  };

  const handleNatChange = (val) => {
    if (val === '' || /^-?\d*\.?\d*$/.test(val)) {
      setDraftResponse(val);
    }
  };

  const handleNatKeypad = (key) => {
    setDraftResponse((prev) => {
      const s = String(prev ?? '');
      if (key === 'BKSP') return s.slice(0, -1);
      if (key === 'CLR') return '';
      if (key === '-') return s.startsWith('-') ? s.slice(1) : `-${s}`;
      if (key === '.' && s.includes('.')) return s;
      return s + key;
    });
  };

  const handleClearResponse = () => {
    const qId = currentQuestion.id;
    const nextResponses = { ...(attempt.responses || {}) };
    delete nextResponses[qId];
    setDraftResponse(currentQuestion.type === 'MSQ' ? [] : '');
    onUpdateAttempt({
      ...attempt,
      responses: nextResponses,
      visited: { ...(attempt.visited || {}), [qId]: true },
    });
  };

  const handleSaveAndNext = () => {
    const nextIdx = currentIndex < questions.length - 1 ? currentIndex + 1 : currentIndex;
    persistCurrentAndGo(nextIdx, { save: true, markReview: false });
  };

  const handleMarkAndNext = () => {
    const nextIdx = currentIndex < questions.length - 1 ? currentIndex + 1 : currentIndex;
    persistCurrentAndGo(nextIdx, { save: true, markReview: true });
  };

  const handlePrevious = () => {
    if (currentIndex > 0) persistCurrentAndGo(currentIndex - 1, { save: true });
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) persistCurrentAndGo(currentIndex + 1, { save: true });
  };

  const handleSwitchSection = (secKey) => {
    const first = sectionGroups[secKey]?.[0];
    if (first) persistCurrentAndGo(first.index, { save: true });
  };

  const handleOpenSubmitModal = () => {
    // Save current draft before displaying summary counts
    persistCurrentAndGo(currentIndex, { save: true });
    setShowSubmitModal(true);
  };

  const diagramUrl = currentQuestion.diagram?.required ? getDiagramUrl(currentQuestion.diagram.assetPath) : null;
  const negText = formatNegativeMarks(currentQuestion);
  const modalRemainingSeconds = Math.max(0, Math.floor((attempt.deadlineAt - Date.now()) / 1000));

  const handleExitSave = () => {
    persistCurrentAndGo(currentIndex, { save: true });
    onExitToHome();
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#f4f6f9]">
      {/* Header */}
      <header className="bg-[#1f4e79] text-white px-4 py-2 flex items-center justify-between gap-3 border-b-2 border-[#123d73] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-sm sm:text-base font-bold truncate">{formatPaperTitle(paper)}</h1>
          <span className="hidden md:inline-block px-2 py-0.5 text-[11px] bg-white/15 rounded">
            CS CBT
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowCalc((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs font-semibold border transition-colors ${
              showCalc
                ? 'bg-amber-400 text-slate-900 border-amber-500'
                : 'bg-white/10 hover:bg-white/20 text-white border-white/25'
            }`}
          >
            Calculator
          </button>

          <CountdownTimer deadlineAt={attempt.deadlineAt} onTimeExpire={onSubmitExam} />

          <button
            type="button"
            onClick={handleExitSave}
            className="hidden sm:inline-block px-2.5 py-1 rounded text-xs bg-white/10 hover:bg-white/20 border border-white/25"
            title="Progress is automatically saved"
          >
            Exit
          </button>
        </div>
      </header>

      {/* Section tabs bar */}
      <div className="bg-white border-b border-slate-300 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1 py-1.5">
          {(['GA', 'CS']).map((secKey) => {
            const active = currentSection === secKey;
            const total = sectionGroups[secKey].length;
            const done = counts[`${secKey}_answered`];
            return (
              <button
                key={secKey}
                type="button"
                onClick={() => handleSwitchSection(secKey)}
                className={`px-3.5 py-1.5 rounded-t text-xs font-semibold border-b-2 transition-colors ${
                  active
                    ? 'bg-[#e8f1fb] text-[#1a5296] border-[#1a5296]'
                    : 'text-slate-600 hover:bg-slate-100 border-transparent'
                }`}
              >
                {getSectionLabel(secKey)} ({done}/{total})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setPaletteOpen((o) => !o)}
          className="lg:hidden px-2.5 py-1 text-xs font-semibold text-[#1a5296] border border-slate-300 rounded bg-slate-50"
        >
          {paletteOpen ? 'Hide Palette' : 'Show Palette'}
        </button>
      </div>

      {/* Main body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Question pane */}
        <section className="flex-1 flex flex-col min-w-0 bg-white">
          {/* Question meta bar */}
          <div className="px-5 py-2 bg-[#f1f5f9] border-b border-slate-300 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-900 text-sm">
                Question No. {currentQuestion.officialNumber ?? currentIndex + 1}
              </span>
              <span className="px-2 py-0.5 rounded bg-[#1a5296] text-white font-semibold">
                {currentQuestion.type}
              </span>
              <span className="text-slate-600 hidden sm:inline">
                ({getSectionLabel(currentSection)})
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-emerald-700 font-semibold">
                Marks: +{currentQuestion.marks}
              </span>
              <span className="text-red-700 font-semibold">
                Negative: {negText === '0' ? '0' : `−${negText}`}
              </span>
            </div>
          </div>

          {/* Scrollable question & answer content */}
          <div className="flex-1 overflow-y-auto px-6 py-5 cbt-scroll space-y-5">
            {/* Question prompt */}
            <div className="text-[15px] text-slate-900 max-w-4xl">
              <MathContent content={currentQuestion.content?.markdown} />
            </div>

            {/* Lazy-loaded diagram */}
            {diagramUrl && (
              <div className="max-w-3xl border border-slate-300 rounded bg-slate-50 p-3">
                {diagramError ? (
                  <div className="text-xs text-red-700 py-4 text-center">
                    Diagram could not be loaded ({currentQuestion.diagram.assetPath}).
                  </div>
                ) : (
                  <div>
                    <img
                      src={diagramUrl}
                      alt={`Diagram for question ${currentQuestion.officialNumber ?? currentIndex + 1}`}
                      loading="lazy"
                      onError={() => setDiagramError(true)}
                      onClick={() => setShowDiagramZoom(true)}
                      className="max-h-[380px] w-auto object-contain mx-auto cursor-zoom-in rounded border border-slate-200 bg-white"
                    />
                    <div className="text-[11px] text-slate-500 text-center mt-1.5">
                      Click image to enlarge
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Answer input area */}
            <div className="max-w-3xl pt-2">
              {currentQuestion.type === 'MCQ' && (
                <div className="space-y-2.5" role="radiogroup" aria-label="Options">
                  {(currentQuestion.options || []).map((opt) => {
                    const selected = draftResponse === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-3 p-3 rounded border cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#e8f1fb] border-[#1a5296]'
                            : 'bg-white border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${currentQuestion.id}`}
                          value={opt.id}
                          checked={selected}
                          onChange={() => handleSelectMcq(opt.id)}
                          className="mt-1 h-4 w-4 accent-[#1a5296] shrink-0"
                        />
                        <span className="font-semibold text-slate-700 shrink-0">({opt.id})</span>
                        <MathContent content={cleanOptionText(opt.text)} inline className="text-[14.5px] text-slate-900" />
                      </label>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === 'MSQ' && (
                <div className="space-y-2.5" role="group" aria-label="Multiple select options">
                  <div className="text-xs text-slate-600 mb-1">
                    Select <strong>one or more</strong> correct options.
                  </div>
                  {(currentQuestion.options || []).map((opt) => {
                    const arr = Array.isArray(draftResponse) ? draftResponse : [];
                    const checked = arr.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`flex items-start gap-3 p-3 rounded border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#e8f1fb] border-[#1a5296]'
                            : 'bg-white border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          value={opt.id}
                          checked={checked}
                          onChange={() => handleToggleMsq(opt.id)}
                          className="mt-1 h-4 w-4 accent-[#1a5296] shrink-0"
                        />
                        <span className="font-semibold text-slate-700 shrink-0">({opt.id})</span>
                        <MathContent content={cleanOptionText(opt.text)} inline className="text-[14.5px] text-slate-900" />
                      </label>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === 'NAT' && (
                <div className="max-w-xs space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Enter your numerical answer:
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draftResponse ?? ''}
                    onChange={(e) => handleNatChange(e.target.value)}
                    placeholder="e.g. 42 or -3.5"
                    className="w-full px-3 py-2 border border-slate-400 rounded font-mono text-base bg-white focus:outline-none focus:border-[#1a5296]"
                  />
                  {/* Virtual numeric keypad */}
                  <div className="bg-slate-100 border border-slate-300 rounded p-2 space-y-1.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {NAT_KEYS.map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => handleNatKeypad(k)}
                          className="h-9 bg-white hover:bg-slate-50 border border-slate-300 rounded font-mono text-sm font-semibold text-slate-900"
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleNatKeypad('BKSP')}
                        className="h-8 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded text-xs font-semibold text-amber-900"
                      >
                        Backspace
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNatKeypad('CLR')}
                        className="h-8 bg-red-50 hover:bg-red-100 border border-red-300 rounded text-xs font-semibold text-red-800"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action bar */}
          <div className="px-4 py-2.5 bg-[#f1f5f9] border-t border-slate-300 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleMarkAndNext}
                className="px-3.5 py-2 rounded bg-white hover:bg-purple-50 border border-purple-400 text-purple-900 text-xs font-semibold"
              >
                Mark for Review & Next
              </button>
              <button
                type="button"
                onClick={handleClearResponse}
                className="px-3.5 py-2 rounded bg-white hover:bg-slate-100 border border-slate-400 text-slate-800 text-xs font-semibold"
              >
                Clear Response
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={handlePrevious}
                className="px-3.5 py-2 rounded bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-400 text-slate-800 text-xs font-semibold"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentIndex === questions.length - 1}
                onClick={handleNext}
                className="px-3.5 py-2 rounded bg-white hover:bg-slate-100 disabled:opacity-50 border border-slate-400 text-slate-800 text-xs font-semibold"
              >
                Next
              </button>
              <button
                type="button"
                onClick={handleSaveAndNext}
                className="px-4 py-2 rounded bg-[#1a5296] hover:bg-[#123d73] text-white text-xs font-semibold"
              >
                Save & Next
              </button>
            </div>
          </div>
        </section>

        {/* Right Question Palette */}
        <aside
          className={`${
            paletteOpen ? 'flex' : 'hidden'
          } lg:flex w-[276px] shrink-0 flex-col border-l border-slate-300 bg-[#f8fafc]`}
        >
          {/* Status legend with counts */}
          <div className="p-3 border-b border-slate-300 bg-white grid grid-cols-2 gap-x-2 gap-y-2 text-[11px] shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="cbt-btn cbt-answered w-6 h-6 text-[10px] shrink-0">{counts.answered}</span>
              <span>Answered</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="cbt-btn cbt-not-answered w-6 h-6 text-[10px] shrink-0">{counts.not_answered}</span>
              <span>Not Answered</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="cbt-btn cbt-not-visited w-6 h-6 text-[10px] shrink-0">{counts.not_visited}</span>
              <span>Not Visited</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="cbt-btn cbt-marked w-6 h-6 text-[10px] shrink-0">{counts.marked}</span>
              <span>Marked Review</span>
            </div>
            <div className="flex items-center gap-1.5 col-span-2">
              <span className="cbt-btn cbt-answered-marked w-6 h-6 text-[10px] shrink-0">{counts.answered_marked}</span>
              <span>Answered & Marked for Review</span>
            </div>
          </div>

          {/* All 65 question buttons grouped by section */}
          <div className="flex-1 overflow-y-auto p-3 cbt-scroll space-y-4">
            {(['GA', 'CS']).map((secKey) => (
              <div key={secKey}>
                <div className="px-2 py-1 mb-2 bg-[#2e6da4] text-white text-xs font-semibold rounded-sm flex items-center justify-between">
                  <span>{getSectionLabel(secKey)}</span>
                  <span className="text-[11px] text-blue-100">{sectionGroups[secKey].length}</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {sectionGroups[secKey].map(({ question, index }) => {
                    const st = getQuestionStatus(attempt, question);
                    const isCurrent = index === currentIndex;
                    return (
                      <button
                        key={question.id}
                        type="button"
                        onClick={() => persistCurrentAndGo(index, { save: true })}
                        className={`cbt-btn h-8 w-full ${STATUS_CLASS[st]} ${
                          isCurrent ? 'cbt-current-ring' : ''
                        }`}
                        title={`Q${question.officialNumber ?? index + 1} (${question.type}, ${question.marks}m)`}
                      >
                        {question.officialNumber ?? index + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Submit Exam */}
          <div className="p-3 bg-white border-t border-slate-300 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleOpenSubmitModal}
              className="w-full py-2.5 rounded bg-[#337ab7] hover:bg-[#286090] disabled:opacity-60 text-white text-sm font-semibold"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Exam'}
            </button>
          </div>
        </aside>
      </div>

      {/* Floating Virtual Scientific Calculator (lazy-loaded) */}
      {showCalc && (
        <Suspense fallback={null}>
          <ScientificCalculator onClose={() => setShowCalc(false)} />
        </Suspense>
      )}

      {/* Diagram Zoom Modal */}
      {showDiagramZoom && diagramUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6"
          onClick={() => setShowDiagramZoom(false)}
        >
          <div
            className="bg-white rounded p-3 max-w-[92vw] max-h-[90vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-2 text-xs font-semibold text-slate-700">
              <span>Question {currentQuestion.officialNumber ?? currentIndex + 1} Diagram</span>
              <button
                type="button"
                onClick={() => setShowDiagramZoom(false)}
                className="px-2 py-0.5 rounded bg-slate-200 hover:bg-slate-300"
              >
                Close
              </button>
            </div>
            <img src={diagramUrl} alt="Enlarged diagram" className="max-w-full h-auto" />
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded shadow-xl max-w-md w-full overflow-hidden">
            <div className="px-5 py-3 bg-[#1f4e79] text-white font-semibold text-sm">
              Confirm Exam Submission
            </div>
            <div className="p-5 space-y-4 text-sm">
              <p className="text-slate-700">
                Are you sure you want to submit <strong>{formatPaperTitle(paper)}</strong>? Once submitted, you cannot change your responses.
              </p>

              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 px-3 py-1.5 text-left">Status</th>
                    <th className="border border-slate-300 px-3 py-1.5 text-right">Count</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5">Answered</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-emerald-700">{counts.answered}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5">Answered & Marked for Review</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-purple-700">{counts.answered_marked}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5">Marked for Review (Unanswered)</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-purple-700">{counts.marked}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5">Not Answered</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-red-700">{counts.not_answered}</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-1.5">Not Visited</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold text-slate-600">{counts.not_visited}</td>
                  </tr>
                  <tr className="bg-slate-50 font-semibold">
                    <td className="border border-slate-300 px-3 py-1.5">Time Remaining</td>
                    <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{formatRemainingTime(modalRemainingSeconds)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowSubmitModal(false)}
                  className="px-4 py-2 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setShowSubmitModal(false);
                    onSubmitExam(false);
                  }}
                  className="px-4 py-2 rounded bg-[#337ab7] hover:bg-[#286090] disabled:opacity-60 text-white text-xs font-semibold"
                >
                  {isSubmitting ? 'Submitting...' : 'Yes, Submit Exam'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
