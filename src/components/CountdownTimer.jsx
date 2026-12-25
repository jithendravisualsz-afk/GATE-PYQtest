import React, { useState, useEffect, useRef } from 'react';
import { formatRemainingTime } from '../lib/examStorage.js';

/**
 * Isolated countdown timer component so the 1-second tick does NOT
 * re-render the entire 65-question ExamInterface or App tree.
 */
function CountdownTimer({ deadlineAt, onTimeExpire, onRemainingChange }) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.floor((deadlineAt - Date.now()) / 1000))
  );
  const expiredFiredRef = useRef(false);

  useEffect(() => {
    expiredFiredRef.current = false;
    if (!deadlineAt) return undefined;

    const tick = () => {
      const left = Math.max(0, Math.floor((deadlineAt - Date.now()) / 1000));
      setRemaining(left);
      if (onRemainingChange) onRemainingChange(left);
      if (left <= 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onTimeExpire(true);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadlineAt, onTimeExpire, onRemainingChange]);

  const isLowTime = remaining <= 300;

  return (
    <div
      className={`px-3 py-1 rounded font-mono text-sm font-bold border ${
        isLowTime
          ? 'bg-red-600 border-red-300 text-white'
          : 'bg-[#123d73] border-blue-400/40 text-white'
      }`}
      aria-label="Time Remaining"
      data-testid="countdown-timer"
    >
      Time Left: {formatRemainingTime(remaining)}
    </div>
  );
}

export default React.memo(CountdownTimer);
