import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import ExamSelectionPage from './components/ExamSelectionPage.jsx';
import InstructionsPage from './components/InstructionsPage.jsx';
import ExamInterface from './components/ExamInterface.jsx';
import { fetchManifest, fetchPaper } from './lib/dataLoader.js';
import {
  clearAttempt,
  createInitialAttempt,
  deleteSubmission,
  getAllPaperStatuses,
  getHistoryEntries,
  loadAttempt,
  loadSubmission,
  loadSubmissionById,
  saveAttempt,
  saveSubmission,
} from './lib/examStorage.js';
import { buildSubmissionResult } from './lib/scoringAdapter.js';

const AnalyticsDashboard = lazy(() => import('./components/AnalyticsDashboard.jsx'));
const HistoryPage = lazy(() => import('./components/HistoryPage.jsx'));

function LoadingView({ label }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] text-sm text-slate-600">
      {label}
    </div>
  );
}

export default function App() {
  const [view, setView] = useState('select'); // 'select' | 'instructions' | 'exam' | 'analytics' | 'history'
  const [manifest, setManifest] = useState(null);
  const [manifestLoading, setManifestLoading] = useState(true);
  const [manifestError, setManifestError] = useState('');
  const [paperStatuses, setPaperStatuses] = useState({});
  const [historyEntries, setHistoryEntries] = useState([]);

  const [selectedPaperMeta, setSelectedPaperMeta] = useState(null);
  const [loadingPaperId, setLoadingPaperId] = useState(null);
  const [activePaper, setActivePaper] = useState(null);
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [activeSubmission, setActiveSubmission] = useState(null);
  const [reviewPaper, setReviewPaper] = useState(null);
  const [reviewPaperLoading, setReviewPaperLoading] = useState(false);
  const [reviewPaperError, setReviewPaperError] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Guard against duplicate submissions (e.g. manual click + timer expiry race)
  const submittedRef = useRef(false);
  const attemptRef = useRef(null);
  const paperRef = useRef(null);

  useEffect(() => {
    attemptRef.current = activeAttempt;
  }, [activeAttempt]);

  useEffect(() => {
    paperRef.current = activePaper;
  }, [activePaper]);

  const refreshStatuses = useCallback(
    (papersList) => {
      setPaperStatuses(getAllPaperStatuses(papersList || manifest?.papers || []));
      setHistoryEntries(getHistoryEntries());
    },
    [manifest]
  );

  const loadCatalog = useCallback(async () => {
    setManifestLoading(true);
    setManifestError('');
    try {
      const data = await fetchManifest();
      setManifest(data);
      setPaperStatuses(getAllPaperStatuses(data.papers));
      setHistoryEntries(getHistoryEntries());
    } catch (err) {
      setManifestError(err?.message || 'Failed to load manifest.');
    } finally {
      setManifestLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const loadPaperForReview = useCallback(
    async (paperId, alreadyLoadedPaper = null) => {
      if (alreadyLoadedPaper && alreadyLoadedPaper.paperId === paperId) {
        setReviewPaper(alreadyLoadedPaper);
        setReviewPaperError('');
        setReviewPaperLoading(false);
        return;
      }

      const meta = manifest?.papers?.find((p) => p.paperId === paperId) || {
        paperId,
        file: `papers/${paperId}.json`,
      };

      setReviewPaperLoading(true);
      setReviewPaperError('');
      try {
        const loaded = await fetchPaper(meta);
        setReviewPaper(loaded);
      } catch (err) {
        setReviewPaperError(err?.message || 'Failed to load paper for review.');
        setReviewPaper(null);
      } finally {
        setReviewPaperLoading(false);
      }
    },
    [manifest]
  );

  const performSubmit = useCallback(
    (autoSubmitted = false) => {
      if (submittedRef.current) return;
      const paper = paperRef.current;
      const attempt = attemptRef.current;
      if (!paper || !attempt || attempt.status === 'submitted') return;

      submittedRef.current = true;
      setIsSubmitting(true);

      const submittedAt = Date.now();
      const result = buildSubmissionResult({
        paper,
        attempt,
        submittedAt,
        autoSubmitted,
      });

      saveSubmission(result);
      clearAttempt(paper.paperId);

      setActiveSubmission(result);
      setReviewPaper(paper);
      setReviewPaperError('');
      setReviewPaperLoading(false);
      setActiveAttempt(null);
      setActivePaper(null);
      setView('analytics');
      setIsSubmitting(false);
      refreshStatuses();
    },
    [refreshStatuses]
  );

  const handleStartExam = (paperMeta, resetExisting = false) => {
    if (resetExisting) {
      clearAttempt(paperMeta.paperId);
      refreshStatuses();
    }
    setSelectedPaperMeta(paperMeta);
    setView('instructions');
  };

  const handleBeginAfterInstructions = async () => {
    if (!selectedPaperMeta) return;
    setLoadingPaperId(selectedPaperMeta.paperId);
    try {
      const paper = await fetchPaper(selectedPaperMeta);
      const freshAttempt = createInitialAttempt(paper);
      saveAttempt(freshAttempt);
      submittedRef.current = false;
      paperRef.current = paper;
      attemptRef.current = freshAttempt;
      setActivePaper(paper);
      setActiveAttempt(freshAttempt);
      setView('exam');
    } catch (err) {
      alert(err?.message || 'Could not load selected paper.');
    } finally {
      setLoadingPaperId(null);
    }
  };

  const handleResumeExam = async (paperMeta) => {
    const saved = loadAttempt(paperMeta.paperId);
    if (!saved || saved.status !== 'in_progress') {
      handleStartExam(paperMeta, false);
      return;
    }

    setLoadingPaperId(paperMeta.paperId);
    try {
      const paper = await fetchPaper(paperMeta);
      submittedRef.current = false;
      paperRef.current = paper;
      attemptRef.current = saved;
      setActivePaper(paper);
      setActiveAttempt(saved);
      setSelectedPaperMeta(paperMeta);

      const left = Math.max(0, Math.floor((saved.deadlineAt - Date.now()) / 1000));
      if (left <= 0) {
        performSubmit(true);
      } else {
        setView('exam');
      }
    } catch (err) {
      alert(err?.message || 'Could not resume selected paper.');
    } finally {
      setLoadingPaperId(null);
    }
  };

  const handleUpdateAttempt = useCallback((nextAttempt) => {
    setActiveAttempt(nextAttempt);
    saveAttempt(nextAttempt);
  }, []);

  const openAnalyticsForSubmission = (submission) => {
    if (!submission) return;
    setActiveSubmission(submission);
    setView('analytics');
    loadPaperForReview(submission.paperId, null);
  };

  const handleViewSubmission = (paperMeta) => {
    const sub = loadSubmission(paperMeta.paperId);
    if (sub) {
      setSelectedPaperMeta(paperMeta);
      openAnalyticsForSubmission(sub);
    }
  };

  const handleOpenHistoryEntry = (entry) => {
    const sub = loadSubmissionById(entry.attemptId);
    if (sub) openAnalyticsForSubmission(sub);
  };

  const handleDeleteHistoryEntry = (attemptId) => {
    deleteSubmission(attemptId);
    refreshStatuses();
    if (activeSubmission?.attemptId === attemptId) {
      setActiveSubmission(null);
      setReviewPaper(null);
    }
  };

  const handleBackToPapers = () => {
    setActivePaper(null);
    setActiveAttempt(null);
    setView('select');
    refreshStatuses();
  };

  if (view === 'instructions' && selectedPaperMeta) {
    return (
      <InstructionsPage
        paperMeta={selectedPaperMeta}
        onBack={handleBackToPapers}
        onBegin={handleBeginAfterInstructions}
      />
    );
  }

  if (view === 'exam' && activePaper && activeAttempt) {
    return (
      <ExamInterface
        paper={activePaper}
        attempt={activeAttempt}
        isSubmitting={isSubmitting}
        onUpdateAttempt={handleUpdateAttempt}
        onSubmitExam={performSubmit}
        onExitToHome={handleBackToPapers}
      />
    );
  }

  if (view === 'analytics' && activeSubmission) {
    return (
      <Suspense fallback={<LoadingView label="Loading analytics dashboard..." />}>
        <AnalyticsDashboard
          submission={activeSubmission}
          paper={reviewPaper}
          paperLoading={reviewPaperLoading}
          paperError={reviewPaperError}
          onBackToPapers={handleBackToPapers}
          onOpenHistory={() => {
            refreshStatuses();
            setView('history');
          }}
          onStartNewAttempt={() => {
            const meta = manifest?.papers?.find((p) => p.paperId === activeSubmission.paperId);
            if (meta) handleStartExam(meta, true);
            else handleBackToPapers();
          }}
        />
      </Suspense>
    );
  }

  if (view === 'history') {
    return (
      <Suspense fallback={<LoadingView label="Loading exam history..." />}>
        <HistoryPage
          entries={historyEntries}
          onBackToPapers={handleBackToPapers}
          onOpenSubmission={handleOpenHistoryEntry}
          onDeleteSubmission={handleDeleteHistoryEntry}
        />
      </Suspense>
    );
  }

  return (
    <ExamSelectionPage
      manifest={manifest}
      statuses={paperStatuses}
      historyCount={historyEntries.length}
      loading={manifestLoading}
      error={manifestError}
      loadingPaperId={loadingPaperId}
      onStartExam={handleStartExam}
      onResumeExam={handleResumeExam}
      onViewSubmission={handleViewSubmission}
      onOpenHistory={() => {
        refreshStatuses();
        setView('history');
      }}
      onRetry={loadCatalog}
    />
  );
}
