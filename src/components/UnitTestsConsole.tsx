import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Play, Terminal, X, XCircle } from 'lucide-react';
import { getUnitTestCases, UnitTestResult } from '../core/tests';

type CategoryFilter = 'Todos' | UnitTestResult['category'];

const CATEGORIES: readonly CategoryFilter[] = [
  'Todos',
  'RNG',
  'Perks',
  'Cola',
  'Fórmulas',
  'Partido',
];

interface UnitTestsConsoleProps {
  onClose?: () => void;
}

export const UnitTestsConsole: React.FC<UnitTestsConsoleProps> = ({ onClose }) => {
  const testCases = useMemo(() => getUnitTestCases(), []);
  const [results, setResults] = useState<UnitTestResult[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('Todos');
  const [runCount, setRunCount] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTestIndex, setCurrentTestIndex] = useState(0);

  const runTokenRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const executeSuite = () => {
    if (isRunning || testCases.length === 0) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;

    setResults([]);
    setIsRunning(true);
    setCurrentTestIndex(1);
    setRunCount((c) => c + 1);

    const runStep = (idx: number) => {
      if (runTokenRef.current !== token) return;

      const testCase = testCases[idx];
      let outcome: UnitTestResult;
      try {
        outcome = testCase.run();
      } catch (err) {
        outcome = {
          id: testCase.id,
          name: testCase.name,
          category: testCase.category,
          passed: false,
          durationMs: 0,
          details: err instanceof Error ? err.message : String(err),
        };
      }

      if (runTokenRef.current !== token) return;
      setResults((prev) => [...prev, outcome]);

      const nextIdx = idx + 1;
      if (nextIdx < testCases.length) {
        setCurrentTestIndex(nextIdx + 1);
        timerRef.current = window.setTimeout(() => runStep(nextIdx), 0);
      } else {
        timerRef.current = null;
        setIsRunning(false);
      }
    };

    timerRef.current = window.setTimeout(() => runStep(0), 0);
  };

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const totalTimeMs = results.reduce((sum, r) => sum + r.durationMs, 0);

  const visibleResults =
    filter === 'Todos' ? results : results.filter((r) => r.category === filter);

  return (
    <section
      aria-label="Consola de Tests Unitarios"
      className="dugout-shelf border-2 border-white/15 rounded-2xl overflow-hidden flex flex-col w-full h-full max-h-full min-h-0"
    >
      {/* Cabecera */}
      <div className="shrink-0 px-3 py-3 sm:px-5 sm:py-4 border-b border-white/12 bg-black/30 space-y-2.5 sm:space-y-3">
        <div className="flex items-start justify-between gap-2.5 min-w-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-b from-[#00f0ff] to-[#0284c7] flex items-center justify-center text-slate-950 shadow-[0_4px_12px_rgba(0,240,255,0.3)] shrink-0">
              <Terminal className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-white leading-tight truncate">
                Consola de Tests Unitarios
              </h2>
              <p className="text-[11px] sm:text-xs text-emerald-200/80 mt-0.5 font-mono-tabular truncate">
                {isRunning
                  ? `Ejecutando ${currentTestIndex} de ${testCases.length}...`
                  : `Motor · ${testCases.length} tests · Ejecución #${runCount} · ${totalTimeMs.toFixed(2)} ms`}
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar consola de tests"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-900/80 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] sm:text-xs font-mono-tabular">
            <span className="text-[#34d399] font-bold">{passedCount} Superados</span>
            <span className="text-slate-500 mx-1.5">/</span>
            <span className={failedCount > 0 ? 'text-[#ff6b6b] font-bold' : 'text-slate-300'}>
              {failedCount} Fallidos
            </span>
          </div>

          <button
            type="button"
            onClick={executeSuite}
            disabled={isRunning}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-bold rounded-xl transition-transform whitespace-nowrap shrink-0 ${
              isRunning
                ? 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed'
                : 'arcade-btn-emerald cursor-pointer'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            {isRunning
              ? `Ejecutando ${currentTestIndex} de ${testCases.length}...`
              : 'Ejecutar tests'}
          </button>
        </div>
      </div>

      {/* Filtros por Categoría */}
      <div className="shrink-0 px-3 py-2 sm:px-5 sm:py-3 border-b border-white/12 bg-black/20 flex flex-wrap items-center gap-1.5 sm:gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold rounded-lg transition-transform whitespace-nowrap cursor-pointer ${
              filter === cat ? 'arcade-btn-gold' : 'arcade-btn-slate'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Tabla de Resultados con scroll interno */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/10">
        {visibleResults.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs font-mono-tabular text-slate-400">
            {isRunning
              ? `Ejecutando ${currentTestIndex} de ${testCases.length}...`
              : results.length === 0
                ? `Pulsa «Ejecutar tests» para verificar ${testCases.length} tests del motor.`
                : 'No hay resultados en esta categoría.'}
          </div>
        ) : (
          visibleResults.map((test) => (
            <div
              key={test.id}
              className={`px-3 py-2.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 min-w-0 ${
                test.passed ? 'hover:bg-white/[0.03]' : 'bg-rose-950/35 hover:bg-rose-950/45'
              }`}
            >
              <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                {test.passed ? (
                  <CheckCircle2
                    className="w-4 h-4 text-[#34d399] shrink-0 mt-0.5"
                    aria-label="Superado"
                  />
                ) : (
                  <XCircle
                    className="w-4 h-4 text-[#ff6b6b] shrink-0 mt-0.5"
                    aria-label="Fallido"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                    <span className="text-[11px] sm:text-xs font-mono-tabular font-bold text-[#00f0ff]">
                      {test.category}
                    </span>
                    <span aria-hidden="true" className="text-slate-500">
                      ·
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-white break-words">
                      {test.name}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] sm:text-xs font-mono-tabular mt-0.5 break-words ${
                      test.passed ? 'text-slate-300' : 'text-rose-200'
                    }`}
                  >
                    {test.details}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pl-6 sm:pl-0 shrink-0 font-mono-tabular text-[11px] sm:text-xs">
                <span className={test.passed ? 'text-[#34d399] font-bold' : 'text-[#ff6b6b] font-bold'}>
                  {test.passed ? 'OK' : 'ERROR'}
                </span>
                <span className="text-slate-400">{test.durationMs.toFixed(2)} ms</span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
