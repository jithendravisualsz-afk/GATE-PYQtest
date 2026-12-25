import React, { useState } from 'react';
import { formatPaperTitle } from '../lib/dataLoader.js';

export default function InstructionsPage({ paperMeta, onBack, onBegin }) {
  const [agreed, setAgreed] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9]">
      <header className="bg-[#1f4e79] text-white border-b-4 border-[#123d73]">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold">{formatPaperTitle(paperMeta)}</h1>
            <p className="text-xs text-blue-100">General Instructions — Please read carefully before starting</p>
          </div>
          <div className="text-right text-xs text-blue-100">
            <div><strong className="text-white">65</strong> Questions • <strong className="text-white">100</strong> Marks</div>
            <div>Duration: <strong className="text-white">180 Minutes</strong></div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-5">
        <div className="bg-white border border-slate-300 rounded shadow-sm overflow-hidden">
          <div className="p-6 space-y-5 text-sm text-slate-800 leading-relaxed max-h-[68vh] overflow-y-auto cbt-scroll">
            <section>
              <h2 className="text-base font-bold text-[#1f4e79] border-b border-slate-200 pb-1.5 mb-2.5">
                1. General Instructions
              </h2>
              <ol className="list-decimal list-inside space-y-1.5">
                <li>The total duration of the examination is <strong>180 minutes</strong> (3 hours). The countdown timer in the top-right corner displays the remaining time.</li>
                <li>The exam deadline is fixed once you begin. Refreshing the page will <strong>not</strong> reset the timer.</li>
                <li>When the timer reaches <code>00:00:00</code>, the examination will be submitted automatically.</li>
                <li>The question paper consists of <strong>65 questions</strong> carrying a total of <strong>100 marks</strong>:
                  <ul className="list-disc list-inside ml-5 mt-1 space-y-0.5 text-slate-700">
                    <li><strong>General Aptitude (GA):</strong> Questions 1 to 10 (15 marks)</li>
                    <li><strong>Computer Science & Information Technology (CS):</strong> Questions 11 to 65 (85 marks)</li>
                  </ul>
                </li>
                <li>A virtual scientific calculator is available during the examination via the <strong>Calculator</strong> button in the header.</li>
                <li>Correct answers, hints, and solutions are strictly hidden during the examination.</li>
              </ol>
            </section>

            <section>
              <h2 className="text-base font-bold text-[#1f4e79] border-b border-slate-200 pb-1.5 mb-2.5">
                2. Question Palette Symbols
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded">
                  <span className="cbt-btn cbt-not-visited w-8 h-8 shrink-0">1</span>
                  <span>You have <strong>not visited</strong> the question yet.</span>
                </div>
                <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded">
                  <span className="cbt-btn cbt-not-answered w-8 h-8 shrink-0">2</span>
                  <span>You have <strong>not answered</strong> the question.</span>
                </div>
                <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded">
                  <span className="cbt-btn cbt-answered w-8 h-8 shrink-0">3</span>
                  <span>You have <strong>answered</strong> the question.</span>
                </div>
                <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded">
                  <span className="cbt-btn cbt-marked w-8 h-8 shrink-0">4</span>
                  <span>You have <strong>NOT answered</strong> the question, but marked it for review.</span>
                </div>
                <div className="flex items-center gap-3 p-2 bg-slate-50 border border-slate-200 rounded sm:col-span-2">
                  <span className="cbt-btn cbt-answered-marked w-8 h-8 shrink-0">5</span>
                  <span>You have <strong>answered AND marked it for review</strong>. It will be considered for evaluation.</span>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-base font-bold text-[#1f4e79] border-b border-slate-200 pb-1.5 mb-2.5">
                3. Marking Scheme
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="border border-slate-300 px-3 py-2 text-left">Question Type</th>
                      <th className="border border-slate-300 px-3 py-2 text-left">Response Format</th>
                      <th className="border border-slate-300 px-3 py-2 text-left">Negative Marking</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 px-3 py-2 font-semibold">MCQ (Multiple Choice)</td>
                      <td className="border border-slate-300 px-3 py-2">Select exactly one option (radio button).</td>
                      <td className="border border-slate-300 px-3 py-2">1-mark: <strong>−1/3</strong> • 2-mark: <strong>−2/3</strong></td>
                    </tr>
                    <tr className="bg-slate-50">
                      <td className="border border-slate-300 px-3 py-2 font-semibold">MSQ (Multiple Select)</td>
                      <td className="border border-slate-300 px-3 py-2">Select one or more options (checkboxes). No partial credit.</td>
                      <td className="border border-slate-300 px-3 py-2"><strong>No negative marking</strong></td>
                    </tr>
                    <tr>
                      <td className="border border-slate-300 px-3 py-2 font-semibold">NAT (Numerical Answer)</td>
                      <td className="border border-slate-300 px-3 py-2">Enter an integer or decimal using keyboard or keypad.</td>
                      <td className="border border-slate-300 px-3 py-2"><strong>No negative marking</strong></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="text-base font-bold text-[#1f4e79] border-b border-slate-200 pb-1.5 mb-2.5">
                4. Answering & Navigation
              </h2>
              <ul className="list-disc list-inside space-y-1">
                <li>Click <strong>Save & Next</strong> to save your response and move to the next question.</li>
                <li>Click <strong>Mark for Review & Next</strong> to flag the question for later review and move forward.</li>
                <li>Click <strong>Clear Response</strong> to deselect or erase your entered response.</li>
                <li>Clicking a question number in the palette saves your current progress and navigates immediately.</li>
              </ul>
            </section>
          </div>

          {/* Declaration footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-300 space-y-3">
            <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#1a5296]"
              />
              <span>
                I have read and understood the instructions. I agree that the countdown timer will begin immediately once I click <strong>I am ready to begin</strong>.
              </span>
            </label>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                ← Back to Papers
              </button>
              <button
                type="button"
                disabled={!agreed}
                onClick={onBegin}
                className="px-5 py-2 rounded bg-[#1a5296] hover:bg-[#123d73] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold"
              >
                I am ready to begin
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
