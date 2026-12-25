import React, { useState, useRef } from 'react';

function factorial(n) {
  if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n || n > 170) return NaN;
  let res = 1;
  for (let i = 2; i <= n; i += 1) res *= i;
  return res;
}

function safeEvalExpression(expr, angleMode) {
  const sanitized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\^/g, '**')
    .replace(/π/g, 'Math.PI');

  // Strict allowlist check before evaluation
  const check = sanitized
    .replace(/\b(Math\.PI|Math\.E|sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|ln|log10|log2|sqrt|cbrt|abs|exp|fact|pow)\b/g, '')
    .replace(/[0-9+\-*/().\s,eE]/g, '');
  if (check.length > 0) {
    throw new Error('Invalid expression');
  }

  const toRad = (x) => (angleMode === 'DEG' ? (x * Math.PI) / 180 : x);
  const fromRad = (x) => (angleMode === 'DEG' ? (x * 180) / Math.PI : x);

  const scope = {
    sin: (x) => Math.sin(toRad(x)),
    cos: (x) => Math.cos(toRad(x)),
    tan: (x) => Math.tan(toRad(x)),
    asin: (x) => fromRad(Math.asin(x)),
    acos: (x) => fromRad(Math.acos(x)),
    atan: (x) => fromRad(Math.atan(x)),
    sinh: Math.sinh,
    cosh: Math.cosh,
    tanh: Math.tanh,
    ln: Math.log,
    log10: Math.log10,
    log2: Math.log2,
    sqrt: Math.sqrt,
    cbrt: Math.cbrt,
    abs: Math.abs,
    exp: Math.exp,
    fact: factorial,
    pow: Math.pow,
  };

  // eslint-disable-next-line no-new-func
  const fn = new Function(...Object.keys(scope), `"use strict"; return (${sanitized});`);
  const result = fn(...Object.values(scope));
  if (typeof result !== 'number' || !Number.isFinite(result)) {
    throw new Error('Math error');
  }
  return result;
}

function formatCalcResult(val) {
  if (Math.abs(val) < 1e-12) return '0';
  return Number(val.toPrecision(12)).toString();
}

export default function ScientificCalculator({ onClose }) {
  const [expression, setExpression] = useState('');
  const [display, setDisplay] = useState('0');
  const [angleMode, setAngleMode] = useState('DEG');
  const [memory, setMemory] = useState(0);
  const [error, setError] = useState('');
  const [pos, setPos] = useState({ x: 80, y: 76 });
  const dragRef = useRef(null);

  const startDrag = (e) => {
    if (e.target.closest('button')) return;
    dragRef.current = { startX: e.clientX - pos.x, startY: e.clientY - pos.y };
    const onMove = (ev) => {
      if (!dragRef.current) return;
      const nx = Math.max(8, Math.min(window.innerWidth - 360, ev.clientX - dragRef.current.startX));
      const ny = Math.max(8, Math.min(window.innerHeight - 400, ev.clientY - dragRef.current.startY));
      setPos({ x: nx, y: ny });
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const append = (token) => {
    setError('');
    setExpression((prev) => prev + token);
  };

  const applyUnary = (fnName) => {
    setError('');
    const current = expression.trim() || display;
    try {
      const val = safeEvalExpression(current, angleMode);
      const wrapped = `${fnName}(${val})`;
      const res = safeEvalExpression(wrapped, angleMode);
      const formatted = formatCalcResult(res);
      setExpression(wrapped);
      setDisplay(formatted);
    } catch {
      setError('Error');
    }
  };

  const handleEquals = () => {
    const target = expression.trim();
    if (!target) return;
    try {
      const res = safeEvalExpression(target, angleMode);
      const formatted = formatCalcResult(res);
      setDisplay(formatted);
      setExpression(formatted);
      setError('');
    } catch {
      setError('Math Error');
    }
  };

  const handleClear = () => {
    setExpression('');
    setDisplay('0');
    setError('');
  };

  const handleBackspace = () => {
    setError('');
    setExpression((prev) => prev.slice(0, -1));
  };

  const handleToggleSign = () => {
    setError('');
    const src = expression.trim() || display;
    if (src === '0' || !src) return;
    if (src.startsWith('-')) {
      setExpression(src.slice(1));
    } else {
      setExpression(`-(${src})`);
    }
  };

  const handleMemory = (op) => {
    const val = Number(display);
    if (op === 'MC') setMemory(0);
    if (op === 'MR') append(String(memory));
    if (op === 'MS' && Number.isFinite(val)) setMemory(val);
    if (op === 'M+' && Number.isFinite(val)) setMemory((m) => m + val);
    if (op === 'M-' && Number.isFinite(val)) setMemory((m) => m - val);
  };

  const btnBase = 'h-8 rounded border text-xs font-semibold transition-colors active:translate-y-px';
  const btnNum = `${btnBase} bg-white hover:bg-slate-100 border-slate-300 text-slate-900`;
  const btnFn = `${btnBase} bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800`;
  const btnOp = `${btnBase} bg-blue-50 hover:bg-blue-100 border-blue-200 text-[#1a5296]`;

  return (
    <div
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className="fixed z-50 w-[348px] bg-[#eceff4] border border-slate-400 rounded shadow-2xl select-none"
      role="dialog"
      aria-label="Virtual Scientific Calculator"
    >
      {/* Draggable header */}
      <div
        onMouseDown={startDrag}
        className="flex items-center justify-between px-3 py-1.5 bg-[#1f4e79] text-white text-xs font-semibold rounded-t cursor-move"
      >
        <span>Scientific Calculator</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
            className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[11px]"
          >
            {angleMode}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Calculator"
            className="px-1.5 py-0.5 rounded hover:bg-red-600 text-xs leading-none"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="p-2.5 space-y-2">
        {/* Screen */}
        <div className="bg-white border border-slate-400 rounded px-2.5 py-1.5 text-right font-mono">
          <div className="text-[11px] text-slate-500 min-h-[16px] truncate">
            {memory !== 0 ? `[M:${formatCalcResult(memory)}] ` : ''}
            {expression || ' '}
          </div>
          <div className={`text-lg font-bold truncate ${error ? 'text-red-600' : 'text-slate-900'}`}>
            {error || display}
          </div>
        </div>

        {/* Memory row */}
        <div className="grid grid-cols-5 gap-1">
          {['MC', 'MR', 'MS', 'M+', 'M-'].map((m) => (
            <button key={m} type="button" onClick={() => handleMemory(m)} className={btnFn}>
              {m}
            </button>
          ))}
        </div>

        {/* Scientific functions */}
        <div className="grid grid-cols-5 gap-1">
          <button type="button" onClick={() => applyUnary('sin')} className={btnFn}>sin</button>
          <button type="button" onClick={() => applyUnary('cos')} className={btnFn}>cos</button>
          <button type="button" onClick={() => applyUnary('tan')} className={btnFn}>tan</button>
          <button type="button" onClick={() => applyUnary('ln')} className={btnFn}>ln</button>
          <button type="button" onClick={() => applyUnary('log10')} className={btnFn}>log</button>

          <button type="button" onClick={() => applyUnary('asin')} className={btnFn}>sin⁻¹</button>
          <button type="button" onClick={() => applyUnary('acos')} className={btnFn}>cos⁻¹</button>
          <button type="button" onClick={() => applyUnary('atan')} className={btnFn}>tan⁻¹</button>
          <button type="button" onClick={() => applyUnary('exp')} className={btnFn}>eˣ</button>
          <button type="button" onClick={() => applyUnary('log2')} className={btnFn}>log₂</button>

          <button type="button" onClick={() => applyUnary('sinh')} className={btnFn}>sinh</button>
          <button type="button" onClick={() => applyUnary('cosh')} className={btnFn}>cosh</button>
          <button type="button" onClick={() => applyUnary('tanh')} className={btnFn}>tanh</button>
          <button type="button" onClick={() => applyUnary('sqrt')} className={btnFn}>√x</button>
          <button type="button" onClick={() => applyUnary('cbrt')} className={btnFn}>∛x</button>

          <button type="button" onClick={() => append('(')} className={btnFn}>(</button>
          <button type="button" onClick={() => append(')')} className={btnFn}>)</button>
          <button type="button" onClick={() => append('^')} className={btnFn}>xʸ</button>
          <button type="button" onClick={() => applyUnary('fact')} className={btnFn}>n!</button>
          <button type="button" onClick={() => applyUnary('abs')} className={btnFn}>|x|</button>
        </div>

        {/* Keypad */}
        <div className="grid grid-cols-5 gap-1">
          <button type="button" onClick={handleBackspace} className={`${btnBase} bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900`}>⌫</button>
          <button type="button" onClick={handleClear} className={`${btnBase} bg-red-50 hover:bg-red-100 border-red-300 text-red-700`}>C</button>
          <button type="button" onClick={handleToggleSign} className={btnFn}>±</button>
          <button type="button" onClick={() => append('π')} className={btnFn}>π</button>
          <button type="button" onClick={() => append('÷')} className={btnOp}>÷</button>

          <button type="button" onClick={() => append('7')} className={btnNum}>7</button>
          <button type="button" onClick={() => append('8')} className={btnNum}>8</button>
          <button type="button" onClick={() => append('9')} className={btnNum}>9</button>
          <button type="button" onClick={() => append('Math.E')} className={btnFn}>e</button>
          <button type="button" onClick={() => append('×')} className={btnOp}>×</button>

          <button type="button" onClick={() => append('4')} className={btnNum}>4</button>
          <button type="button" onClick={() => append('5')} className={btnNum}>5</button>
          <button type="button" onClick={() => append('6')} className={btnNum}>6</button>
          <button type="button" onClick={() => append('^2')} className={btnFn}>x²</button>
          <button type="button" onClick={() => append('-')} className={btnOp}>−</button>

          <button type="button" onClick={() => append('1')} className={btnNum}>1</button>
          <button type="button" onClick={() => append('2')} className={btnNum}>2</button>
          <button type="button" onClick={() => append('3')} className={btnNum}>3</button>
          <button type="button" onClick={() => append('**(-1)')} className={btnFn}>1/x</button>
          <button type="button" onClick={() => append('+')} className={btnOp}>+</button>

          <button type="button" onClick={() => append('0')} className={`${btnNum} col-span-2`}>0</button>
          <button type="button" onClick={() => append('.')} className={btnNum}>.</button>
          <button
            type="button"
            onClick={handleEquals}
            className={`${btnBase} col-span-2 bg-[#4cae4c] hover:bg-[#449d44] border-[#398439] text-white text-sm`}
          >
            =
          </button>
        </div>
      </div>
    </div>
  );
}
