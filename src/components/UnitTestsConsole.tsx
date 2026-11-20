import React, { useEffect, useState } from 'react';
import { CheckCircle2, Play, Terminal, XCircle } from 'lucide-react';
import { runAllUnitTests, UnitTestResult } from '../core/tests';

type CategoryFilter = 'Todos' | UnitTestResult['category'];

const CATEGORIES: readonly CategoryFilter[] = [
  'Todos',
  'RNG',
  'Perks',
  'Cola',
  'Fórmulas',
  'Partido',
];

export const UnitTestsConsole: React.FC = () => {
  const [results, setResults] = useState<UnitTestResult[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('Todos');
  const [runCount, setRunCount] = useState(0);

  const executeSuite = () => {
    const output = runAllUnitTests();
    setResults(output);
    setRunCount((c) => c + 1);
  };

  useEffect(() => {
    executeSuite();
  }, []);

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const totalTimeMs = results.reduce((sum, r) => sum + r.durationMs, 0);

  const visibleResults =
    filter === 'Todos' ? results : results.filter((r) => r.category === filter);

  return (
    <section
      aria-label="Consola de Tests Unitarios"
      className="dugout-shelf border-2 border-white/15 rounded-2xl overflow-hidden"
    >
      {/* Cabecera */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-white/12 bg-black/25">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#00f0ff] to-[#0284c7] flex items-center justify-center text-slate-950 shadow-[0_4px_12px_rgba(0,240,255,0.3)] shrink-0">
            <Terminal className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white leading-none">
              Consola de Tests Unitarios
            </h2>
            <p className="text-xs text-emerald-200/80 mt-1 font-mono-tabular">
              Verificación del motor sin interfaz · Ejecución #{runCount} · {totalTimeMs.toFixed(2)} ms
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-xs font-mono-tabular">
            <span className="text-[#34d399] font-bold">{passedCount} Superados</span>
            <span className="text-slate-500 mx-2">/</span>
            <span className={failedCount > 0 ? 'text-[#ff6b6b] font-bold' : 'text-slate-300'}>
              {failedCount} Fallidos
            </span>
          </div>

          <button
            type="button"
            onClick={executeSuite}
            className="arcade-btn-emerald inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-transform whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            Ejecutar Tests
          </button>
        </div>
      </div>

      {/* Filtros por Categoría */}
      <div className="px-5 py-3 border-b border-white/12 bg-black/20 flex flex-wrap items-center gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-transform whitespace-nowrap cursor-pointer ${
              filter === cat ? 'arcade-btn-gold' : 'arcade-btn-slate'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Tabla de Resultados */}
      <div className="divide-y divide-white/10">
        {visibleResults.map((test) => (
          <div
            key={test.id}
            className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-white/[0.03]"
          >
            <div className="flex items-start gap-3 min-w-0">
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
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono-tabular font-bold text-[#00f0ff]">
                    {test.category}
                  </span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className="text-sm font-semibold text-white">{test.name}</span>
                </div>
                <p className="text-xs font-mono-tabular text-slate-300 mt-0.5">
                  {test.details}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 pl-7 sm:pl-0 shrink-0 font-mono-tabular text-xs">
              <span className={test.passed ? 'text-[#34d399] font-bold' : 'text-[#ff6b6b] font-bold'}>
                {test.passed ? 'OK' : 'ERROR'}
              </span>
              <span className="text-slate-400">{test.durationMs.toFixed(2)} ms</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
