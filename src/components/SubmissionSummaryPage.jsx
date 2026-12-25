import React from 'react';
import { formatRemainingTime } from '../lib/examStorage.js';

export default function SubmissionSummaryPage({ submission, onBackToPapers, onStartNewAttempt }) {
  if (!submission) return null;
  const rs = submission.responseSummary || {};
  const secs = rs.sections || {};

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9]">
      <header className="bg-[#1f4e79] text-white border-b-4 border-[#123d73]">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold">GATE {submission.year} — {submission.session}</h1>
            <p className="text-xs text-blue-100">Examination Submission Confirmation</p>
          </div>
          <span className="px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-semibold">
            {submission.autoSubmitted ? 'Auto-Submitted' : 'Submitted'}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-6 py-8">
        <div className="bg-white border border-slate-300 rounded shadow-sm p-6 space-y-6">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-xl font-bold text-slate-900">Your exam has been submitted successfully.</h2>
            <p className="text-sm text-slate-600 mt-1">
              {submission.autoSubmitted
                ? 'The examination timer expired and your saved responses were submitted automatically.'
                : 'Your responses have been saved locally and recorded for review.'}
            </p>
            <div className="mt-2 text-xs text-slate-500">
              Attempt ID: <span className="font-mono">{submission.attemptId}</span> • Time Taken:{' '}
              <span className="font-mono font-semibold text-slate-700">
                {formatRemainingTime(submission.timeTakenSeconds)}
              </span>{' '}
              • Submitted at: {new Date(submission.submittedAt).toLocaleString()}
            </div>
          </div>

          {/* Response summary grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded">
              <div className="text-xl font-bold text-slate-900">{rs.totalQuestions ?? 65}</div>
              <div className="text-xs text-slate-600">Total</div>
            </div>
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded">
              <div className="text-xl font-bold text-emerald-700">{rs.totalAttempted ?? 0}</div>
              <div className="text-xs text-emerald-800">Attempted</div>
            </div>
            <div className="p-3 bg-red-50 border border-red-200 rounded">
              <div className="text-xl font-bold text-red-700">{rs.notAnswered ?? 0}</div>
              <div className="text-xs text-red-800">Not Answered</div>
            </div>
            <div className="p-3 bg-purple-50 border border-purple-200 rounded">
              <div className="text-xl font-bold text-purple-700">
                {(rs.markedOnly ?? 0) + (rs.answeredAndMarked ?? 0)}
              </div>
              <div className="text-xs text-purple-800">Marked Review</div>
            </div>
            <div className="p-3 bg-slate-100 border border-slate-300 rounded">
              <div className="text-xl font-bold text-slate-700">{rs.notVisited ?? 0}</div>
              <div className="text-xs text-slate-600">Not Visited</div>
            </div>
          </div>

          {/* Section breakdown */}
          <div>
            <h3 className="text-sm font-bold text-slate-800 mb-2">Section-wise Response Summary</h3>
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-3 py-2 text-left">Section</th>
                  <th className="border border-slate-300 px-3 py-2 text-right">Questions</th>
                  <th className="border border-slate-300 px-3 py-2 text-right">Attempted</th>
                  <th className="border border-slate-300 px-3 py-2 text-right">Marked for Review</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-300 px-3 py-2 font-medium">General Aptitude (GA)</td>
                  <td className="border border-slate-300 px-3 py-2 text-right">{secs.GA?.total ?? 0}</td>
                  <td className="border border-slate-300 px-3 py-2 text-right">{secs.GA?.attempted ?? 0}</td>
                  <td className="border border-slate-300 px-3 py-2 text-right">{secs.GA?.marked ?? 0}</td>
                </tr>
                <tr className="bg-slate-50">
                  <td className="border border-slate-300 px-3 py-2 font-medium">Computer Science (CS)</td>
                  <td className="border border-slate-300 px-3 py-2 text-right">{secs.CS?.total ?? 0}</td>
                  <td className="border border-slate-300 px-3 py-2 text-right">{secs.CS?.attempted ?? 0}</td>
                  <td className="border border-slate-300 px-3 py-2 text-right">{secs.CS?.marked ?? 0}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3 bg-blue-50 border border-blue-200 rounded text-xs text-[#123d73]">
            Detailed performance analytics will be added in the next phase. A structured submission record (including official marking evaluation and per-question response data) has been saved locally under <code>localStorage</code>.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToPapers}
              className="px-4 py-2 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold"
            >
              ← Back to Paper Selection
            </button>
            <button
              type="button"
              onClick={onStartNewAttempt}
              className="px-4 py-2 rounded bg-[#1a5296] hover:bg-[#123d73] text-white text-xs font-semibold"
            >
              Start Fresh Attempt
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
