import React, { useState, useMemo } from 'react';
import QuestionReview from './QuestionReview.jsx';
import { computeAnalytics } from '../lib/analyticsEngine.js';
import { formatDurationCompact, formatRemainingTime } from '../lib/examStorage.js';

function pctWidth(val, max) {
  if (!max || max <= 0) return '0%';
  return `${Math.max(0, Math.min(100, (val / max) * 100)).toFixed(1)}%`;
}

function fmtNum(val) {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  return Number(val.toFixed(2)).toString();
}

function MetricCard({ label, value, sub, tone = 'slate' }) {
  const tones = {
    blue: 'bg-blue-50/70 border-blue-200 text-[#123d73]',
    green: 'bg-emerald-50/70 border-emerald-200 text-emerald-800',
    red: 'bg-red-50/70 border-red-200 text-red-800',
    amber: 'bg-amber-50/70 border-amber-200 text-amber-900',
    purple: 'bg-purple-50/70 border-purple-200 text-purple-900',
    slate: 'bg-white border-slate-300 text-slate-900',
  };
  return (
    <div className={`rounded border p-3.5 ${tones[tone] || tones.slate}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-2xl font-bold mt-1 leading-tight">{value}</div>
      {sub && <div className="text-[11px] text-slate-600 mt-1">{sub}</div>}
    </div>
  );
}

function BreakdownTable({ title, rows, showSubjectBadge = false }) {
  return (
    <div className="bg-white border border-slate-300 rounded overflow-hidden">
      <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-300 flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <th className="px-3 py-2 text-left font-semibold">Category</th>
              <th className="px-3 py-2 text-right font-semibold">Qs</th>
              <th className="px-3 py-2 text-right font-semibold">Earned / Avail</th>
              <th className="px-3 py-2 text-left font-semibold w-28">Score Bar</th>
              <th className="px-3 py-2 text-right font-semibold">Correct</th>
              <th className="px-3 py-2 text-right font-semibold">Wrong</th>
              <th className="px-3 py-2 text-right font-semibold">Unatt.</th>
              <th className="px-3 py-2 text-right font-semibold">Accuracy</th>
              <th className="px-3 py-2 text-right font-semibold">Attempt %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((r) => (
              <tr key={r.key} className={r.key === 'unclassified' ? 'bg-slate-50/70' : 'hover:bg-slate-50'}>
                <td className="px-3 py-2 font-medium text-slate-900">
                  {r.label}
                  {showSubjectBadge && r.key === 'unclassified' && (
                    <span className="ml-1.5 px-1.5 py-0.5 text-[10px] rounded bg-slate-200 text-slate-600">
                      Unverified / Unknown
                    </span>
                  )}
                  {r.mtaCount > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 text-[10px] rounded bg-amber-100 text-amber-800">
                      +{r.mtaCount} MTA
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right text-slate-700">{r.totalQuestions}</td>
                <td className="px-3 py-2 text-right font-semibold text-slate-900 whitespace-nowrap">
                  {fmtNum(r.earnedMarks)} / {fmtNum(r.availableMarks)}
                </td>
                <td className="px-3 py-2">
                  <div className="h-2.5 w-full bg-slate-200 rounded overflow-hidden">
                    <div
                      className={`h-full rounded ${r.earnedMarks < 0 ? 'bg-red-500' : 'bg-[#1a5296]'}`}
                      style={{ width: pctWidth(Math.max(0, r.earnedMarks), r.availableMarks) }}
                    />
                  </div>
                </td>
                <td className="px-3 py-2 text-right text-emerald-700 font-semibold">{r.correct}</td>
                <td className="px-3 py-2 text-right text-red-700 font-semibold">{r.incorrect}</td>
                <td className="px-3 py-2 text-right text-slate-500">{r.unattempted}</td>
                <td className="px-3 py-2 text-right font-semibold text-slate-800">
                  {r.accuracyPct !== null ? `${r.accuracyPct}%` : '—'}
                </td>
                <td className="px-3 py-2 text-right text-slate-700">
                  {r.attemptRatePct !== null ? `${r.attemptRatePct}%` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AnalyticsDashboard({
  submission,
  paper,
  paperLoading,
  paperError,
  onBackToPapers,
  onOpenHistory,
  onStartNewAttempt,
}) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'time' | 'review'
  const [reviewFocusQuestionId, setReviewFocusQuestionId] = useState(null);

  const analytics = useMemo(() => computeAnalytics(submission, paper), [submission, paper]);

  if (!submission || !analytics) return null;

  const { overall, subjects, strongSubjects, weakSubjects, sections, types, markValues, timeAnalysis, subjectVerification } = analytics;

  const handleJumpToReview = (questionId) => {
    setReviewFocusQuestionId(questionId);
    setActiveTab('review');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9]">
      {/* Header */}
      <header className="bg-[#1f4e79] text-white border-b-4 border-[#123d73]">
        <div className="max-w-6xl mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold">
                GATE {submission.year} — {submission.session}
              </h1>
              <span className="px-2 py-0.5 text-[11px] font-semibold rounded bg-emerald-600 text-white">
                {submission.autoSubmitted ? 'Auto-Submitted' : 'Completed'}
              </span>
            </div>
            <p className="text-xs text-blue-100 mt-0.5">
              Post-Exam Performance Analytics • Attempted {new Date(submission.submittedAt).toLocaleString()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 border border-white/25 text-xs font-semibold"
            >
              Exam History
            </button>
            <button
              type="button"
              onClick={onStartNewAttempt}
              className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 border border-white/25 text-xs font-semibold"
            >
              Retake Paper
            </button>
            <button
              type="button"
              onClick={onBackToPapers}
              className="px-3 py-1.5 rounded bg-white text-[#1f4e79] hover:bg-blue-50 text-xs font-semibold"
            >
              All Papers
            </button>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-slate-300 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 flex items-center gap-1">
          {[
            { id: 'overview', label: 'Scorecard & Analysis' },
            { id: 'time', label: 'Time Analysis' },
            { id: 'review', label: 'Question Review (65)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'text-[#1a5296] border-[#1a5296] bg-blue-50/40'
                  : 'text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-6 space-y-6">
        {activeTab === 'overview' && (
          <>
            {/* Reconciliation & Score Banner */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">Overall Scorecard</h2>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                    overall.reconciles
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-red-50 text-red-800 border-red-200'
                  }`}
                >
                  {overall.reconciles
                    ? 'Score reconciled with official marking engine'
                    : 'Score reconciliation mismatch'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <MetricCard
                  label="Total Score"
                  value={`${fmtNum(overall.earnedMarks)} / ${fmtNum(overall.availableMarks)}`}
                  sub={`${overall.scorePct}% of total marks`}
                  tone="blue"
                />
                <MetricCard
                  label="Positive Marks"
                  value={`+${fmtNum(overall.positiveMarks)}`}
                  sub={overall.mtaCount > 0 ? `Includes +${fmtNum(overall.mtaMarks)} MTA` : 'From correct answers'}
                  tone="green"
                />
                <MetricCard
                  label="Negative Marks"
                  value={`−${fmtNum(overall.negativeMarks)}`}
                  sub="Deducted on wrong MCQs"
                  tone="red"
                />
                <MetricCard
                  label="Total Time Taken"
                  value={formatRemainingTime(overall.timeTakenSeconds)}
                  sub="Out of 03:00:00"
                  tone="slate"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <MetricCard
                  label="Correct"
                  value={overall.correct}
                  sub="Non-MTA graded correct"
                  tone="green"
                />
                <MetricCard
                  label="Incorrect"
                  value={overall.incorrect}
                  sub="Graded wrong"
                  tone="red"
                />
                <MetricCard
                  label="Unattempted"
                  value={overall.unattempted}
                  sub="Not answered"
                  tone="slate"
                />
                <MetricCard
                  label="Accuracy"
                  value={overall.accuracyPct !== null ? `${overall.accuracyPct}%` : '—'}
                  sub={`${overall.correct} / ${overall.accuracyDenominator} (excl. MTA)`}
                  tone="blue"
                />
                <MetricCard
                  label="Attempt Rate"
                  value={overall.attemptRatePct !== null ? `${overall.attemptRatePct}%` : '—'}
                  sub={`${overall.attemptedNonMta} / ${overall.attemptDenominator} (excl. MTA)`}
                  tone="purple"
                />
              </div>

              {overall.mtaCount > 0 && (
                <div className="p-3 rounded bg-amber-50 border border-amber-300 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong>Marks to All (MTA):</strong> This paper has{' '}
                    <strong>{overall.mtaCount}</strong> MTA question{overall.mtaCount > 1 ? 's' : ''} awarding{' '}
                    <strong>+{fmtNum(overall.mtaMarks)}</strong> mark{overall.mtaMarks > 1 ? 's' : ''} regardless of response.
                  </span>
                  <span className="text-amber-800">Excluded from accuracy & attempt denominators.</span>
                </div>
              )}
            </section>

            {/* Marks Lost Breakdown */}
            <section className="bg-white border border-slate-300 rounded p-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-800">Where Marks Were Lost</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded bg-red-50 border border-red-200">
                  <div className="text-slate-600">Negative Penalty Deducted</div>
                  <div className="text-lg font-bold text-red-700 mt-0.5">−{fmtNum(overall.negativeMarks)} marks</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">From {overall.incorrect} wrong response{overall.incorrect !== 1 ? 's' : ''}</div>
                </div>
                <div className="p-3 rounded bg-orange-50 border border-orange-200">
                  <div className="text-slate-600">Potential Marks Missed (Wrong)</div>
                  <div className="text-lg font-bold text-orange-800 mt-0.5">{fmtNum(overall.marksMissedIncorrect)} marks</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">Face value of incorrect questions</div>
                </div>
                <div className="p-3 rounded bg-slate-100 border border-slate-300">
                  <div className="text-slate-600">Unattempted Question Marks</div>
                  <div className="text-lg font-bold text-slate-800 mt-0.5">{fmtNum(overall.marksUnattempted)} marks</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">From {overall.unattempted} skipped question{overall.unattempted !== 1 ? 's' : ''}</div>
                </div>
              </div>
              <div className="h-4 w-full bg-slate-200 rounded overflow-hidden flex" title="Marks Composition">
                <div
                  className="bg-emerald-500 h-full"
                  style={{ width: pctWidth(overall.positiveMarks, overall.availableMarks) }}
                  title={`Positive Earned: ${fmtNum(overall.positiveMarks)}`}
                />
                <div
                  className="bg-orange-400 h-full"
                  style={{ width: pctWidth(overall.marksMissedIncorrect, overall.availableMarks) }}
                  title={`Missed on Wrong: ${fmtNum(overall.marksMissedIncorrect)}`}
                />
                <div
                  className="bg-slate-400 h-full"
                  style={{ width: pctWidth(overall.marksUnattempted, overall.availableMarks) }}
                  title={`Unattempted: ${fmtNum(overall.marksUnattempted)}`}
                />
              </div>
              <div className="flex flex-wrap gap-4 text-[11px] text-slate-600">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />Positive Earned</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-orange-400 inline-block" />Missed on Wrong</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-slate-400 inline-block" />Unattempted</span>
              </div>
            </section>

            {/* Section, Type & Mark breakdowns */}
            <BreakdownTable title="General Aptitude vs Computer Science" rows={sections} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <BreakdownTable title="Performance by Question Type (MCQ / MSQ / NAT)" rows={types} />
              <BreakdownTable title="Performance by Weightage (1-Mark vs 2-Mark)" rows={markValues} />
            </div>

            {/* Subject-wise analysis */}
            <section className="space-y-3">
              <div className="text-xs text-slate-600 bg-blue-50 border border-blue-200 rounded px-3.5 py-2">
                Subject breakdown combines upstream verified metadata with the local subject overlay (<strong>{subjectVerification.verifiedCount}</strong> classified questions).
                {subjectVerification.unclassifiedCount > 0 && (
                  <span> <strong>{subjectVerification.unclassifiedCount}</strong> ambiguous question{subjectVerification.unclassifiedCount !== 1 ? 's are' : ' is'} grouped separately under <strong>Unclassified / Ambiguous</strong>.</span>
                )}
              </div>

              <BreakdownTable title="Subject-wise Performance" rows={subjects} showSubjectBadge />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-emerald-300 rounded p-4">
                  <h3 className="text-sm font-bold text-emerald-800 mb-2">Strong Verified Subjects (≥70% Accuracy)</h3>
                  {strongSubjects.length === 0 ? (
                    <p className="text-xs text-slate-500">No verified subjects meet the threshold yet (minimum 2 graded attempts required).</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {strongSubjects.map((s) => (
                        <li key={s.key} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                          <span className="font-medium text-slate-800">{s.label}</span>
                          <span className="font-semibold text-emerald-700">
                            {s.accuracyPct}% ({s.correct}/{s.attemptedNonMta})
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bg-white border border-red-300 rounded p-4">
                  <h3 className="text-sm font-bold text-red-800 mb-2">Weak Verified Subjects (&lt;50% Accuracy)</h3>
                  {weakSubjects.length === 0 ? (
                    <p className="text-xs text-slate-500">No verified subjects fall below 50% accuracy (minimum 2 graded attempts required).</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs">
                      {weakSubjects.map((s) => (
                        <li key={s.key} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                          <span className="font-medium text-slate-800">{s.label}</span>
                          <span className="font-semibold text-red-700">
                            {s.accuracyPct}% ({s.correct}/{s.attemptedNonMta})
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>

            <div className="text-[11px] text-slate-500 text-center">
              No rank, percentile, or predicted GATE score is fabricated here — all figures are computed strictly from your submitted responses and the official answer key.
            </div>
          </>
        )}

        {activeTab === 'time' && (
          <section className="space-y-4">
            {!timeAnalysis.available ? (
              <div className="bg-white border border-slate-300 rounded p-8 text-center space-y-2">
                <h3 className="text-base font-bold text-slate-800">Per-Question Timing Not Available</h3>
                <p className="text-sm text-slate-600 max-w-lg mx-auto">
                  {timeAnalysis.reason} New exam attempts automatically track active time spent on each question across visits.
                </p>
                <div className="text-xs text-slate-500 pt-1">
                  Total exam duration recorded: <strong>{formatRemainingTime(overall.timeTakenSeconds)}</strong>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <MetricCard
                    label="Tracked Question Time"
                    value={formatDurationCompact(timeAnalysis.totalTrackedSeconds)}
                    sub={`Exam clock: ${formatRemainingTime(overall.timeTakenSeconds)}`}
                    tone="blue"
                  />
                  <MetricCard
                    label="Avg / Attempted Q"
                    value={formatDurationCompact(timeAnalysis.avgPerAttemptedSeconds)}
                    sub="Mean active time"
                    tone="slate"
                  />
                  <MetricCard
                    label="Time on Correct"
                    value={formatDurationCompact(timeAnalysis.byOutcome.correctSeconds)}
                    sub={`${overall.correct} questions`}
                    tone="green"
                  />
                  <MetricCard
                    label="Time on Incorrect"
                    value={formatDurationCompact(timeAnalysis.byOutcome.incorrectSeconds)}
                    sub={`${overall.incorrect} questions`}
                    tone="red"
                  />
                </div>

                {/* Subject-wise time distribution */}
                <div className="bg-white border border-slate-300 rounded p-4 space-y-3">
                  <h3 className="text-sm font-bold text-slate-800">Subject-wise Time Distribution</h3>
                  <div className="space-y-2.5">
                    {timeAnalysis.bySubject.map((s) => (
                      <div key={s.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-800">{s.label}</span>
                          <span className="text-slate-600">
                            <strong>{formatDurationCompact(s.timeSeconds)}</strong> ({s.sharePct}% • avg {formatDurationCompact(s.avgSeconds)}/Q)
                          </span>
                        </div>
                        <div className="h-2.5 w-full bg-slate-200 rounded overflow-hidden">
                          <div className="h-full bg-[#1a5296] rounded" style={{ width: `${Math.max(1, s.sharePct)}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Time-consuming questions */}
                <div className="bg-white border border-slate-300 rounded overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-300">
                    <h3 className="text-sm font-bold text-slate-800">Most Time-Consuming Questions</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 text-left">Question</th>
                          <th className="px-3 py-2 text-left">Subject</th>
                          <th className="px-3 py-2 text-left">Type</th>
                          <th className="px-3 py-2 text-left">Result</th>
                          <th className="px-3 py-2 text-right">Time Spent</th>
                          <th className="px-3 py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {timeAnalysis.slowestQuestions.map((q) => (
                          <tr key={q.questionId} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-semibold text-slate-900">
                              Q{q.officialNumber} <span className="text-slate-500 font-normal">({q.marks}m)</span>
                            </td>
                            <td className="px-3 py-2 text-slate-700">{q.subjectLabel}</td>
                            <td className="px-3 py-2 text-slate-700">{q.type}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                  q.status === 'correct'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : q.status === 'incorrect'
                                      ? 'bg-red-100 text-red-800'
                                      : q.status === 'mta'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-slate-200 text-slate-700'
                                }`}
                              >
                                {q.status}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold text-slate-900">
                              {formatDurationCompact(q.timeSeconds)}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleJumpToReview(q.questionId)}
                                className="text-[#1a5296] hover:underline font-semibold"
                              >
                                Inspect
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
          </section>
        )}

        {activeTab === 'review' && (
          <QuestionReview
            reviewItems={analytics.reviewItems}
            paperLoading={paperLoading}
            paperError={paperError}
            hasTimingData={timeAnalysis.available}
            initialQuestionId={reviewFocusQuestionId}
          />
        )}
      </main>
    </div>
  );
}
