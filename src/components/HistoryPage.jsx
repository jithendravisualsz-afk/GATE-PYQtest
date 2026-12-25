import React, { useState, useMemo } from 'react';
import { formatRemainingTime } from '../lib/examStorage.js';

function ScoreTrendChart({ entries }) {
  if (!entries || entries.length < 2) {
    return (
      <div className="text-xs text-slate-500 py-6 text-center">
        Complete at least 2 attempts to view score improvement over time.
      </div>
    );
  }

  const ordered = [...entries].sort((a, b) => (a.submittedAt || 0) - (b.submittedAt || 0));
  const width = 760;
  const height = 180;
  const padX = 44;
  const padY = 24;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const scores = ordered.map((e) => e.totalScore ?? 0);
  const minS = Math.min(0, ...scores);
  const maxS = Math.max(100, ...scores);
  const span = Math.max(1, maxS - minS);

  const points = ordered.map((e, i) => {
    const x = padX + (i / (ordered.length - 1)) * innerW;
    const y = padY + innerH - (((e.totalScore ?? 0) - minS) / span) * innerH;
    return { x, y, entry: e };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
  const delta = scores[scores.length - 1] - scores[0];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600">
          Showing <strong>{ordered.length}</strong> chronological attempts
        </span>
        <span className={`font-semibold ${delta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
          Trend: {delta >= 0 ? '+' : ''}{delta.toFixed(2)} marks from first to latest
        </span>
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[460px] h-44 bg-slate-50 border border-slate-200 rounded">
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padY + innerH - ((tick - minS) / span) * innerH;
            if (y < padY - 2 || y > padY + innerH + 2) return null;
            return (
              <g key={tick}>
                <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#cbd5e1" strokeDasharray="3,3" strokeWidth="1" />
                <text x={padX - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                  {tick}
                </text>
              </g>
            );
          })}
          <polyline fill="none" stroke="#1a5296" strokeWidth="2.5" points={polyline} />
          {points.map((p, idx) => (
            <g key={p.entry.attemptId}>
              <circle cx={p.x} cy={p.y} r="4.5" fill="#1a5296" stroke="#fff" strokeWidth="1.5" />
              <text x={p.x} y={p.y - 9} textAnchor="middle" fontSize="10" fontWeight="600" fill="#123d73">
                {Number(p.entry.totalScore).toFixed(1)}
              </text>
              <text x={p.x} y={height - 6} textAnchor="middle" fontSize="9.5" fill="#64748b">
                #{idx + 1}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

export default function HistoryPage({ entries, onBackToPapers, onOpenSubmission, onDeleteSubmission }) {
  const [paperFilter, setPaperFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const paperOptions = useMemo(() => {
    const map = new Map();
    for (const e of entries) {
      if (!map.has(e.paperId)) {
        map.set(e.paperId, `GATE ${e.year} — ${e.session}`);
      }
    }
    return [...map.entries()];
  }, [entries]);

  const attemptOrdinalById = useMemo(() => {
    const byPaper = {};
    const ordered = [...entries].sort((a, b) => (a.submittedAt || 0) - (b.submittedAt || 0));
    const map = {};
    for (const e of ordered) {
      byPaper[e.paperId] = (byPaper[e.paperId] || 0) + 1;
      map[e.attemptId] = byPaper[e.paperId];
    }
    return map;
  }, [entries]);

  const filtered = useMemo(
    () => (paperFilter === 'all' ? entries : entries.filter((e) => e.paperId === paperFilter)),
    [entries, paperFilter]
  );

  const confirmTarget = entries.find((e) => e.attemptId === confirmDeleteId);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9]">
      <header className="bg-[#1f4e79] text-white border-b-4 border-[#123d73]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold">Exam History</h1>
            <p className="text-xs text-blue-100 mt-0.5">
              All completed local attempts • Preserved independently when retaking papers
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToPapers}
            className="px-3.5 py-1.5 rounded bg-white text-[#1f4e79] hover:bg-blue-50 text-xs font-semibold"
          >
            ← Back to Papers
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-6 space-y-5">
        {entries.length === 0 ? (
          <div className="bg-white border border-slate-300 rounded p-10 text-center space-y-3">
            <h2 className="text-base font-bold text-slate-800">No Completed Attempts Yet</h2>
            <p className="text-sm text-slate-600">
              Complete any examination paper to view your score trend and detailed analytics here.
            </p>
            <button
              type="button"
              onClick={onBackToPapers}
              className="px-4 py-2 rounded bg-[#1a5296] hover:bg-[#123d73] text-white text-xs font-semibold"
            >
              Browse Papers
            </button>
          </div>
        ) : (
          <>
            {/* Filter & Score Trend */}
            <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-800">Score Improvement Over Time</h2>
                <select
                  value={paperFilter}
                  onChange={(e) => setPaperFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-xs font-medium text-slate-800"
                >
                  <option value="all">All Papers ({entries.length})</option>
                  {paperOptions.map(([id, label]) => (
                    <option key={id} value={id}>{label}</option>
                  ))}
                </select>
              </div>
              <ScoreTrendChart entries={filtered} />
            </div>

            {/* Attempts Table */}
            <div className="bg-white border border-slate-300 rounded overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-300 text-sm font-bold text-slate-800">
                Saved Attempts ({filtered.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Paper</th>
                      <th className="px-4 py-2.5 text-left">Date</th>
                      <th className="px-4 py-2.5 text-right">Score</th>
                      <th className="px-4 py-2.5 text-right">Accuracy</th>
                      <th className="px-4 py-2.5 text-right">Attempted</th>
                      <th className="px-4 py-2.5 text-right">Duration</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filtered.map((entry) => (
                      <tr key={entry.attemptId} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          <span>GATE {entry.year} — {entry.session}</span>
                          {attemptOrdinalById[entry.attemptId] === 1 ? (
                            <span className="ml-2 px-1.5 py-0.5 text-[10px] rounded bg-blue-100 text-[#123d73]">
                              1st Attempt
                            </span>
                          ) : (
                            <span className="ml-2 px-1.5 py-0.5 text-[10px] rounded bg-purple-100 text-purple-800">
                              Repeat #{attemptOrdinalById[entry.attemptId]}
                            </span>
                          )}
                          {entry.autoSubmitted && (
                            <span className="ml-1.5 px-1.5 py-0.5 text-[10px] rounded bg-amber-100 text-amber-800">
                              Auto
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                          {new Date(entry.submittedAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-[#123d73] whitespace-nowrap">
                          {Number(entry.totalScore).toFixed(2)} / {entry.maxMarks ?? 100}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-800 font-semibold">
                          {entry.accuracyPct !== null && entry.accuracyPct !== undefined ? `${entry.accuracyPct}%` : '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {entry.totalAttempted}/{entry.totalQuestions}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-700">
                          {formatRemainingTime(entry.timeTakenSeconds)}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => onOpenSubmission(entry)}
                            className="px-2.5 py-1 rounded bg-[#1a5296] hover:bg-[#123d73] text-white font-semibold"
                          >
                            View Analysis
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.attemptId)}
                            className="px-2.5 py-1 rounded bg-white hover:bg-red-50 border border-red-300 text-red-700 font-semibold"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>

      {/* Delete Confirmation Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 rounded shadow-xl max-w-sm w-full overflow-hidden">
            <div className="px-4 py-3 bg-red-700 text-white text-sm font-semibold">
              Delete Attempt?
            </div>
            <div className="p-4 space-y-4 text-xs text-slate-700">
              <p>
                Permanently delete your attempt of{' '}
                <strong>GATE {confirmTarget.year} — {confirmTarget.session}</strong> from{' '}
                <strong>{new Date(confirmTarget.submittedAt).toLocaleString()}</strong>? This cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-3.5 py-1.5 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteSubmission(confirmTarget.attemptId);
                    setConfirmDeleteId(null);
                  }}
                  className="px-3.5 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
