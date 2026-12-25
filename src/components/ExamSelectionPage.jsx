import React from 'react';
import { formatRemainingTime } from '../lib/examStorage.js';

export default function ExamSelectionPage({
  manifest,
  statuses,
  historyCount = 0,
  loading,
  error,
  loadingPaperId,
  onStartExam,
  onResumeExam,
  onViewSubmission,
  onOpenHistory,
  onRetry,
}) {
  const papers = manifest?.papers || [];

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9]">
      {/* Top header */}
      <header className="bg-[#1f4e79] text-white border-b-4 border-[#123d73] shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight">GATE CSE CBT Examination Simulator</h1>
            <p className="text-xs text-blue-100 mt-0.5">
              Official-style Computer Based Test • Local Private Study Mode
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right text-xs text-blue-100 hidden sm:block">
              <div className="font-semibold text-white">
                {manifest ? `${manifest.paperCount} Papers • ${manifest.totalQuestions} Questions` : 'Loading catalog...'}
              </div>
              <div>Data stored locally • No account required</div>
            </div>
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-3.5 py-2 rounded bg-white/10 hover:bg-white/20 border border-white/25 text-xs font-semibold text-white whitespace-nowrap"
            >
              Exam History{historyCount > 0 ? ` (${historyCount})` : ''}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Select Examination Paper</h2>
            <p className="text-sm text-slate-600">
              Each mock follows the standard GATE pattern: 65 questions, 100 marks, 180 minutes.
            </p>
          </div>
        </div>

        {loading && (
          <div className="bg-white border border-slate-300 rounded p-8 text-center text-sm text-slate-600">
            Loading examination manifest from local data package...
          </div>
        )}

        {error && !loading && (
          <div className="bg-red-50 border border-red-300 rounded p-5 text-sm text-red-800 space-y-3">
            <div className="font-semibold">Unable to load examination papers</div>
            <p>{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && papers.length === 0 && (
          <div className="bg-white border border-slate-300 rounded p-8 text-center text-sm text-slate-600">
            No examination papers found in manifest.
          </div>
        )}

        {!loading && !error && papers.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {papers.map((paper) => {
              const status = statuses?.[paper.paperId] || {};
              const isLoadingThis = loadingPaperId === paper.paperId;
              const remainingSec = status.canResume
                ? Math.max(0, Math.floor((status.attempt.deadlineAt - Date.now()) / 1000))
                : 0;
              const answeredCount = status.canResume
                ? Object.keys(status.attempt.responses || {}).filter((k) => {
                    const v = status.attempt.responses[k];
                    return Array.isArray(v) ? v.length > 0 : String(v ?? '').trim().length > 0;
                  }).length
                : 0;

              return (
                <div
                  key={paper.paperId}
                  className="bg-white border border-slate-300 rounded-md flex flex-col justify-between shadow-sm hover:border-[#1a5296] transition-colors"
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div>
                        <span className="inline-block px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide bg-blue-50 text-[#1a5296] border border-blue-200 rounded">
                          {paper.session}
                        </span>
                        <h3 className="text-lg font-bold text-slate-900 mt-1.5">
                          GATE {paper.year}
                        </h3>
                      </div>
                      {status.canResume ? (
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 rounded">
                          In Progress
                        </span>
                      ) : status.hasSubmitted ? (
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 rounded">
                          Submitted
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 rounded">
                          Not Started
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 border border-slate-200 rounded p-2 text-xs mb-3">
                      <div>
                        <div className="font-bold text-slate-900">{paper.questionCount}</div>
                        <div className="text-slate-500">Questions</div>
                      </div>
                      <div className="border-x border-slate-200">
                        <div className="font-bold text-slate-900">{paper.totalMarks}</div>
                        <div className="text-slate-500">Marks</div>
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">180</div>
                        <div className="text-slate-500">Minutes</div>
                      </div>
                    </div>

                    {paper.typeBreakdown && (
                      <div className="flex items-center justify-between text-[11px] text-slate-600 mb-2">
                        <span>MCQ: <strong>{paper.typeBreakdown.MCQ ?? 0}</strong></span>
                        <span>MSQ: <strong>{paper.typeBreakdown.MSQ ?? 0}</strong></span>
                        <span>NAT: <strong>{paper.typeBreakdown.NAT ?? 0}</strong></span>
                      </div>
                    )}

                    {status.canResume && (
                      <div className="mt-2 px-2.5 py-1.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
                        <span>Saved: {answeredCount}/{paper.questionCount}</span>
                        <span className="font-mono font-semibold">{formatRemainingTime(remainingSec)} left</span>
                      </div>
                    )}
                  </div>

                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 rounded-b-md flex items-center gap-2">
                    {status.canResume ? (
                      <>
                        <button
                          type="button"
                          disabled={Boolean(loadingPaperId)}
                          onClick={() => onResumeExam(paper)}
                          className="flex-1 px-3 py-2 rounded bg-[#1a5296] hover:bg-[#123d73] disabled:opacity-60 text-white text-xs font-semibold"
                        >
                          {isLoadingThis ? 'Loading...' : 'Resume Exam'}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(loadingPaperId)}
                          onClick={() => onStartExam(paper, true)}
                          className="px-3 py-2 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold"
                        >
                          Reattempt
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={Boolean(loadingPaperId)}
                          onClick={() => onStartExam(paper, false)}
                          className="flex-1 px-3 py-2 rounded bg-[#1a5296] hover:bg-[#123d73] disabled:opacity-60 text-white text-xs font-semibold"
                        >
                          {isLoadingThis ? 'Loading...' : status.hasSubmitted ? 'Reattempt Exam' : 'Start Exam'}
                        </button>
                        {status.hasSubmitted && (
                          <button
                            type="button"
                            onClick={() => onViewSubmission(paper)}
                            className="px-3 py-2 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold"
                          >
                            Analytics
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 text-center text-[11px] text-slate-500">
        Local private study simulator. Question papers and diagrams remain outside builds and Git commits.
      </footer>
    </div>
  );
}
