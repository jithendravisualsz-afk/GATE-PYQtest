import React, { useState, useMemo, useEffect } from 'react';
import MathContent from './MathContent.jsx';
import { cleanOptionText, getDiagramUrl } from '../lib/dataLoader.js';
import { isOptionCorrect, formatScore } from '../lib/gateScoring.js';
import { formatDurationCompact } from '../lib/examStorage.js';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'correct', label: 'Correct' },
  { id: 'incorrect', label: 'Incorrect' },
  { id: 'unattempted', label: 'Unattempted' },
  { id: 'marked', label: 'Marked for Review' },
];

function formatUserResponse(item) {
  if (!item.attempted || item.response === null || item.response === undefined) {
    return 'Not Attempted';
  }
  if (Array.isArray(item.response)) {
    return item.response.length > 0 ? item.response.join(', ') : 'Not Attempted';
  }
  return String(item.response);
}

export default function QuestionReview({
  reviewItems,
  paperLoading,
  paperError,
  hasTimingData,
  initialQuestionId = null,
}) {
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(initialQuestionId || reviewItems?.[0]?.questionId || null);
  const [diagramError, setDiagramError] = useState(false);

  const filteredItems = useMemo(() => {
    if (!reviewItems) return [];
    return reviewItems.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'correct') return item.status === 'correct';
      if (filter === 'incorrect') return item.status === 'incorrect';
      if (filter === 'unattempted') return item.status === 'unattempted';
      if (filter === 'marked') return Boolean(item.markedForReview);
      return true;
    });
  }, [reviewItems, filter]);

  useEffect(() => {
    if (initialQuestionId) {
      setFilter('all');
      setSelectedId(initialQuestionId);
    }
  }, [initialQuestionId]);

  useEffect(() => {
    if (!filteredItems.some((i) => i.questionId === selectedId)) {
      setSelectedId(filteredItems[0]?.questionId || null);
    }
    setDiagramError(false);
  }, [filteredItems, selectedId]);

  if (paperLoading) {
    return (
      <div className="bg-white border border-slate-300 rounded p-8 text-center text-sm text-slate-600">
        Loading original question paper for review...
      </div>
    );
  }

  if (paperError) {
    return (
      <div className="bg-red-50 border border-red-300 rounded p-6 text-sm text-red-800">
        Could not load original paper content: {paperError}
      </div>
    );
  }

  const currentIndex = filteredItems.findIndex((i) => i.questionId === selectedId);
  const current = currentIndex >= 0 ? filteredItems[currentIndex] : null;
  const rawQ = current?.question;
  const diagramUrl = rawQ?.diagram?.required ? getDiagramUrl(rawQ.diagram.assetPath) : null;

  const paletteClass = (item) => {
    if (item.status === 'correct') return 'bg-emerald-600 text-white border-emerald-700';
    if (item.status === 'incorrect') return 'bg-red-600 text-white border-red-700';
    if (item.status === 'mta') return 'bg-amber-500 text-white border-amber-600';
    return 'bg-slate-100 text-slate-700 border-slate-300';
  };

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="bg-white border border-slate-300 rounded p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTERS.map((f) => {
            const count = reviewItems.filter((item) => {
              if (f.id === 'all') return true;
              if (f.id === 'marked') return Boolean(item.markedForReview);
              return item.status === f.id;
            }).length;
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#1a5296] text-white border-[#1a5296]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {f.label} ({count})
              </button>
            );
          })}
        </div>
        <div className="text-xs text-slate-500">
          Official keys only • Detailed solutions are not generated
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-300 rounded p-8 text-center text-sm text-slate-600">
          No questions match the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_270px] gap-4 items-start">
          {/* Active Question Detail */}
          <div className="bg-white border border-slate-300 rounded overflow-hidden">
            {/* Header */}
            <div className="px-5 py-3 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-900 text-sm">Q{current.officialNumber}</span>
                <span className="px-2 py-0.5 rounded bg-[#1a5296] text-white font-semibold">{current.type}</span>
                <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700">{current.subjectLabel}</span>
                {current.markedForReview && (
                  <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200 font-semibold">
                    Marked for Review
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {hasTimingData && (
                  <span className="text-slate-600 font-mono">
                    Time: {current.timeSpentMs !== null ? formatDurationCompact(current.timeSpentMs / 1000) : '—'}
                  </span>
                )}
                <span
                  className={`px-2 py-0.5 rounded font-bold ${
                    current.status === 'correct'
                      ? 'bg-emerald-100 text-emerald-800'
                      : current.status === 'incorrect'
                        ? 'bg-red-100 text-red-800'
                        : current.status === 'mta'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {current.status === 'mta'
                    ? `MTA (+${current.scoreAwarded})`
                    : `${formatScore(current.scoreAwarded)} / ${current.marks}`}
                </span>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-5">
              {rawQ ? (
                <>
                  <div className="text-[15px] text-slate-900">
                    <MathContent content={rawQ.content?.markdown} />
                  </div>

                  {diagramUrl && (
                    <div className="border border-slate-300 rounded bg-slate-50 p-3">
                      {diagramError ? (
                        <div className="text-xs text-red-700 py-3 text-center">
                          Diagram unavailable ({rawQ.diagram.assetPath}).
                        </div>
                      ) : (
                        <img
                          src={diagramUrl}
                          alt={`Diagram for Q${current.officialNumber}`}
                          loading="lazy"
                          onError={() => setDiagramError(true)}
                          className="max-h-[380px] w-auto object-contain mx-auto rounded bg-white border border-slate-200"
                        />
                      )}
                    </div>
                  )}

                  {/* Options highlighting for MCQ / MSQ */}
                  {(current.type === 'MCQ' || current.type === 'MSQ') && (
                    <div className="space-y-2">
                      {(rawQ.options || []).map((opt) => {
                        const isAccepted = current.adaptedQuestion
                          ? isOptionCorrect(current.adaptedQuestion, opt.id)
                          : false;
                        const userSelected = Array.isArray(current.response)
                          ? current.response.includes(opt.id)
                          : current.response === opt.id;

                        let style = 'bg-white border-slate-300';
                        let badge = null;
                        if (isAccepted && userSelected) {
                          style = 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-400';
                          badge = <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white shrink-0">Your Correct Selection</span>;
                        } else if (isAccepted) {
                          style = 'bg-emerald-50 border-emerald-400';
                          badge = <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">Accepted Answer</span>;
                        } else if (userSelected) {
                          style = 'bg-red-50 border-red-400 ring-1 ring-red-300';
                          badge = <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white shrink-0">Your Wrong Selection</span>;
                        }

                        return (
                          <div key={opt.id} className={`flex items-start justify-between gap-3 p-3 rounded border ${style}`}>
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="font-semibold text-slate-700 shrink-0">({opt.id})</span>
                              <MathContent content={cleanOptionText(opt.text)} inline className="text-sm text-slate-900" />
                            </div>
                            {badge}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Official Answer Summary Box */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200">
                    <div
                      className={`p-3 rounded border ${
                        current.status === 'correct'
                          ? 'bg-emerald-50 border-emerald-300'
                          : current.status === 'incorrect'
                            ? 'bg-red-50 border-red-300'
                            : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      <div className="text-slate-500 font-semibold uppercase text-[10px]">Your Submitted Response</div>
                      <div className="font-mono text-sm font-bold text-slate-900 mt-1">
                        {formatUserResponse(current)}
                      </div>
                    </div>
                    <div className="p-3 rounded border bg-emerald-50 border-emerald-300">
                      <div className="text-emerald-800 font-semibold uppercase text-[10px]">Official Accepted Answer</div>
                      <div className="font-mono text-sm font-bold text-emerald-900 mt-1">
                        {current.officialAnswerText || rawQ.answer?.officialKeyRaw || '—'}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-sm text-slate-600">
                  Original question content is unavailable for this item.
                </div>
              )}
            </div>

            {/* Prev / Next */}
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-300 flex items-center justify-between">
              <button
                type="button"
                disabled={currentIndex <= 0}
                onClick={() => setSelectedId(filteredItems[currentIndex - 1].questionId)}
                className="px-3.5 py-1.5 rounded bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 text-xs font-semibold text-slate-800"
              >
                ← Previous
              </button>
              <span className="text-xs text-slate-500">
                {currentIndex + 1} of {filteredItems.length}
              </span>
              <button
                type="button"
                disabled={currentIndex >= filteredItems.length - 1}
                onClick={() => setSelectedId(filteredItems[currentIndex + 1].questionId)}
                className="px-3.5 py-1.5 rounded bg-white hover:bg-slate-100 disabled:opacity-40 border border-slate-300 text-xs font-semibold text-slate-800"
              >
                Next →
              </button>
            </div>
          </div>

          {/* Right review palette */}
          <aside className="bg-white border border-slate-300 rounded p-3 space-y-3 lg:sticky lg:top-16">
            <div className="text-xs font-bold text-slate-800">Question Palette</div>
            <div className="grid grid-cols-5 gap-1.5 max-h-[60vh] overflow-y-auto cbt-scroll pr-1">
              {filteredItems.map((item) => {
                const active = item.questionId === selectedId;
                return (
                  <button
                    key={item.questionId}
                    type="button"
                    onClick={() => setSelectedId(item.questionId)}
                    className={`relative h-8 rounded border text-xs font-bold transition-opacity ${paletteClass(item)} ${
                      active ? 'ring-2 ring-[#1a5296] ring-offset-1' : 'hover:opacity-90'
                    }`}
                  >
                    {item.officialNumber}
                    {item.markedForReview && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-purple-600 border border-white" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-600 pt-2 border-t border-slate-200">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />Correct</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />Incorrect</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />MTA</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-slate-200 border border-slate-300 inline-block" />Unatt.</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-purple-600 inline-block" />Review</span>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
