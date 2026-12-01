import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Play,
  Square,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import {
  ArchetypeBalanceReport,
  ArchetypeBotId,
  createArchetypeBalanceRunner,
  createFormationBalanceRunner,
  FormationBalanceReport,
  formatArchetypeBalanceTextTable,
  formatFormationBalanceTextTable,
  SimLang,
} from '../core/archetypeBalanceSim';
import {
  DAILY_MUTATORS,
  pickLocalizedText,
} from '../core/daily';
import { DailyModifierId, FormationId } from '../core/types';
import {
  BalanceSimulationReport,
  createBalanceSimulationRunner,
  getUnitTestCases,
  UnitTestResult,
} from '../core/tests';

type CategoryFilter = 'Todos' | UnitTestResult['category'];
type ConsoleTab = 'tests' | 'balance';
type BalanceViewMode = 'archetypes' | 'general' | 'formations';

const CATEGORIES: readonly CategoryFilter[] = [
  'Todos',
  'RNG',
  'Perks',
  'Cola',
  'Fórmulas',
  'Partido',
  'Rankings',
];

const CATEGORY_LABELS: Record<SimLang, Record<CategoryFilter, string>> = {
  es: {
    Todos: 'Todos',
    RNG: 'RNG',
    Perks: 'Talentos',
    Cola: 'Cola',
    Fórmulas: 'Fórmulas',
    Partido: 'Partido',
    Rankings: 'Rankings',
  },
  en: {
    Todos: 'All',
    RNG: 'RNG',
    Perks: 'Talents',
    Cola: 'Queue',
    Fórmulas: 'Formulas',
    Partido: 'Match',
    Rankings: 'Rankings',
  },
};

const BOT_DISPLAY_NAMES: Record<SimLang, Record<ArchetypeBotId, string>> = {
  es: {
    TIKI_TAKA: 'Tiki-Taka',
    CONTRAGOLPE: 'Contragolpe',
    MURO: 'Muro',
    ESTRELLAS: 'Estrellas',
    AZAR: 'Azar (Control)',
  },
  en: {
    TIKI_TAKA: 'Tiki-Taka',
    CONTRAGOLPE: 'Counter',
    MURO: 'The Wall',
    ESTRELLAS: 'Galácticos',
    AZAR: 'Random (Control)',
  },
};

const CONSOLE_TEXTS: Record<
  SimLang,
  {
    consoleAria: string;
    title: string;
    closeAria: string;
    tabTests: string;
    tabBalance: string;
    failedLabel: string;
    btnRunArchetypes: string;
    btnSimulating: string;
    btnRunGeneral: string;
    btnRunFormations: string;
    btnRunTests: string;
    btnCancel: string;
    btnCancelAria: string;
    runningTestOf: (current: number, total: number) => string;
    headerSummary: (testsCount: number, runCount: number, ms: string) => string;
    simulatingArchetypesHeader: (bot: string, done: number, total: number, pct: number) => string;
    simulatingGeneralHeader: (progress: string) => string;
    simulatingFormationsHeader: (formation: string, done: number, total: number, pct: number) => string;
    formationSummaryLine: (runsPerFormation: number, totalRuns: number, ms: string) => string;
    promptRunTests: (count: number) => string;
    noCategoryResults: string;
    passedAria: string;
    failedAria: string;
    okBadge: string;
    errBadge: string;
    balancePrompt: string;
    archetypeSummaryLine: (runsPerBot: number, totalRuns: number, ms: string) => string;
    generalSummaryLine: (baseRuns: number, sweepRuns: number, ms: string) => string;
    viewArchetypes: string;
    viewFormations: string;
    viewGeneral: string;
    copied: string;
    copyTable: string;
    tableAria: string;
    cancelledNotice: string;
    progressLabel: (done: number, total: number, pct: number) => string;
    mutatorSelectorLabel: string;
    btnLaunchMutator: string;
  }
> = {
  es: {
    consoleAria: 'Consola de Tests Unitarios',
    title: 'Consola de Tests Unitarios',
    closeAria: 'Cerrar consola de tests',
    tabTests: 'Tests',
    tabBalance: 'Equilibrio',
    failedLabel: 'Fallidos',
    btnRunArchetypes: 'Simular Arquetipos (4 + Azar)',
    btnSimulating: 'Simulando...',
    btnRunGeneral: 'Simulación General',
    btnRunFormations: 'Simular Formaciones (4)',
    btnRunTests: 'Ejecutar tests',
    btnCancel: 'Cancelar',
    btnCancelAria: 'Cancelar simulación en curso',
    runningTestOf: (current, total) => `Ejecutando ${current} de ${total}...`,
    headerSummary: (testsCount, runCount, ms) =>
      `Motor · ${testsCount} tests · Ejecución #${runCount} · ${ms} ms`,
    simulatingArchetypesHeader: (bot, done, total, pct) =>
      `Arquetipos · ${bot} · ${done}/${total} runs (${pct}%)`,
    simulatingGeneralHeader: (progress) => `Equilibrio general · ${progress}`,
    simulatingFormationsHeader: (formation, done, total, pct) =>
      `Formaciones · ${formation} · ${done}/${total} runs (${pct}%)`,
    formationSummaryLine: (runsPerFormation, totalRuns, ms) =>
      `4 formaciones × ${runsPerFormation} runs (${totalRuns} total) · D1-D4 · 1 vida · ${ms} ms`,
    promptRunTests: (count) =>
      `Pulsa «Ejecutar tests» para verificar ${count} tests del motor.`,
    noCategoryResults: 'No hay resultados en esta categoría.',
    passedAria: 'Superado',
    failedAria: 'Fallido',
    okBadge: 'OK',
    errBadge: 'ERROR',
    balancePrompt:
      'Pulsa «Simular Arquetipos (4 + Azar)» para medir por separado Tiki-Taka, Contragolpe, Muro, Estrellas y Azar con los 16 Talentos de arquetipo y tienda de 2 ofertas.',
    archetypeSummaryLine: (runsPerBot, totalRuns, ms) =>
      `5 bots × ${runsPerBot} runs (${totalRuns} total) · 1 vida · ${ms} ms`,
    generalSummaryLine: (baseRuns, sweepRuns, ms) =>
      `${baseRuns} runs base · ${sweepRuns} runs/variante · 1 vida · ${ms} ms`,
    viewArchetypes: 'Arquetipos',
    viewFormations: 'Formaciones',
    viewGeneral: 'General',
    copied: '¡Copiada!',
    copyTable: 'Copiar tabla',
    tableAria: 'Tabla de resultados de simulación de equilibrio',
    cancelledNotice: 'Simulación cancelada por el usuario.',
    progressLabel: (done, total, pct) => `${done} / ${total} (${pct}%)`,
    mutatorSelectorLabel: 'Forzar mutador (prueba)',
    btnLaunchMutator: 'Probar mutador',
  },
  en: {
    consoleAria: 'Unit Tests Console',
    title: 'Unit Tests Console',
    closeAria: 'Close tests console',
    tabTests: 'Tests',
    tabBalance: 'Balance',
    failedLabel: 'Failed',
    btnRunArchetypes: 'Simulate Archetypes (4 + Random)',
    btnSimulating: 'Simulating...',
    btnRunGeneral: 'General Simulation',
    btnRunFormations: 'Simulate Formations (4)',
    btnRunTests: 'Run tests',
    btnCancel: 'Cancel',
    btnCancelAria: 'Cancel running simulation',
    runningTestOf: (current, total) => `Running ${current} of ${total}...`,
    headerSummary: (testsCount, runCount, ms) =>
      `Engine · ${testsCount} tests · Run #${runCount} · ${ms} ms`,
    simulatingArchetypesHeader: (bot, done, total, pct) =>
      `Archetypes · ${bot} · ${done}/${total} runs (${pct}%)`,
    simulatingGeneralHeader: (progress) => `General balance · ${progress}`,
    simulatingFormationsHeader: (formation, done, total, pct) =>
      `Formations · ${formation} · ${done}/${total} runs (${pct}%)`,
    formationSummaryLine: (runsPerFormation, totalRuns, ms) =>
      `4 formations × ${runsPerFormation} runs (${totalRuns} total) · D1-D4 · 1 life · ${ms} ms`,
    promptRunTests: (count) =>
      `Press "Run tests" to verify ${count} engine unit tests.`,
    noCategoryResults: 'No results in this category.',
    passedAria: 'Passed',
    failedAria: 'Failed',
    okBadge: 'OK',
    errBadge: 'ERROR',
    balancePrompt:
      'Press "Simulate Archetypes (4 + Random)" to measure Tiki-Taka, Counter, The Wall, Galácticos, and Random separately with the 16 archetype Talents and 2-offer shop.',
    archetypeSummaryLine: (runsPerBot, totalRuns, ms) =>
      `5 bots × ${runsPerBot} runs (${totalRuns} total) · 1 life · ${ms} ms`,
    generalSummaryLine: (baseRuns, sweepRuns, ms) =>
      `${baseRuns} base runs · ${sweepRuns} runs/variant · 1 life · ${ms} ms`,
    viewArchetypes: 'Archetypes',
    viewFormations: 'Formations',
    viewGeneral: 'General',
    copied: 'Copied!',
    copyTable: 'Copy table',
    tableAria: 'Balance simulation results table',
    cancelledNotice: 'Simulation cancelled by user.',
    progressLabel: (done, total, pct) => `${done} / ${total} (${pct}%)`,
    mutatorSelectorLabel: 'Force mutator (test)',
    btnLaunchMutator: 'Test mutator',
  },
};

interface SimProgressState {
  mode: BalanceViewMode;
  pct: number;
  done: number;
  total: number;
  botId: ArchetypeBotId | null;
  formation?: FormationId | null;
  label: string;
}

interface UnitTestsConsoleProps {
  onClose?: () => void;
  lang?: SimLang;
  onLaunchMutatorTest?: (modifierId: DailyModifierId) => void;
}

export const UnitTestsConsole: React.FC<UnitTestsConsoleProps> = ({
  onClose,
  lang = 'es',
  onLaunchMutatorTest,
}) => {
  const testCases = useMemo(() => getUnitTestCases(), []);
  const [uiLang, setUiLang] = useState<SimLang>(lang);
  const [selectedTestMutator, setSelectedTestMutator] = useState<DailyModifierId>(
    'CATENACCIO_EXTREMO'
  );
  const [activeTab, setActiveTab] = useState<ConsoleTab>('tests');
  const [results, setResults] = useState<UnitTestResult[]>([]);
  const [filter, setFilter] = useState<CategoryFilter>('Todos');
  const [runCount, setRunCount] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTestIndex, setCurrentTestIndex] = useState(0);

  const [isSimulatingBalance, setIsSimulatingBalance] = useState(false);
  const [simProgress, setSimProgress] = useState<SimProgressState | null>(null);
  const [balanceView, setBalanceView] = useState<BalanceViewMode>('archetypes');
  const [archetypeReport, setArchetypeReport] =
    useState<ArchetypeBalanceReport | null>(null);
  const [balanceReport, setBalanceReport] =
    useState<BalanceSimulationReport | null>(null);
  const [formationReport, setFormationReport] =
    useState<FormationBalanceReport | null>(null);
  const [wasCancelled, setWasCancelled] = useState(false);
  const [copiedTable, setCopiedTable] = useState(false);

  const runTokenRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const tableRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setUiLang(lang);
  }, [lang]);

  useEffect(() => {
    return () => {
      runTokenRef.current += 1;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const t = CONSOLE_TEXTS[uiLang];
  const anyRunning = isRunning || isSimulatingBalance;

  const cancelActiveSimulation = () => {
    runTokenRef.current += 1;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIsSimulatingBalance(false);
    setSimProgress(null);
    setWasCancelled(true);
  };

  const executeSuite = () => {
    if (anyRunning || testCases.length === 0) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;

    setActiveTab('tests');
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

  const executeArchetypeSimulation = () => {
    if (anyRunning) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;

    const runner = createArchetypeBalanceRunner(100, 5);
    setActiveTab('balance');
    setBalanceView('archetypes');
    setArchetypeReport(null);
    setWasCancelled(false);
    setCopiedTable(false);
    setIsSimulatingBalance(true);
    setSimProgress({
      mode: 'archetypes',
      pct: 0,
      done: 0,
      total: runner.totalRuns,
      botId: runner.getCurrentBotId(),
      label: '',
    });

    const tick = () => {
      if (runTokenRef.current !== token) return;
      runner.runNextBatch();
      if (runTokenRef.current !== token) return;

      if (!runner.isDone()) {
        setSimProgress({
          mode: 'archetypes',
          pct: runner.getProgressPct(),
          done: runner.getCompletedRuns(),
          total: runner.totalRuns,
          botId: runner.getCurrentBotId(),
          label: '',
        });
        timerRef.current = window.setTimeout(tick, 0);
      } else {
        const report = runner.finalize(uiLang);
        setArchetypeReport(report);
        setSimProgress(null);
        setIsSimulatingBalance(false);
        timerRef.current = null;
      }
    };

    timerRef.current = window.setTimeout(tick, 10);
  };

  const executeBalanceSimulation = () => {
    if (anyRunning) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;

    const runner = createBalanceSimulationRunner(100);
    setActiveTab('balance');
    setBalanceView('general');
    setBalanceReport(null);
    setWasCancelled(false);
    setCopiedTable(false);
    setIsSimulatingBalance(true);
    setSimProgress({
      mode: 'general',
      pct: 0,
      done: 0,
      total: runner.totalSteps,
      botId: null,
      label: `1/${runner.totalSteps} · ${runner.getNextStepLabel()}`,
    });

    let stepIdx = 0;

    const tick = () => {
      if (runTokenRef.current !== token) return;
      runner.runNextStep();
      stepIdx += 1;
      if (runTokenRef.current !== token) return;

      if (!runner.isDone()) {
        const pct = Math.round((stepIdx / Math.max(1, runner.totalSteps)) * 100);
        setSimProgress({
          mode: 'general',
          pct,
          done: stepIdx,
          total: runner.totalSteps,
          botId: null,
          label: `${stepIdx + 1}/${runner.totalSteps} · ${runner.getNextStepLabel()}`,
        });
        timerRef.current = window.setTimeout(tick, 0);
      } else {
        const report = runner.finalize();
        setBalanceReport(report);
        setSimProgress(null);
        setIsSimulatingBalance(false);
        timerRef.current = null;
      }
    };

    timerRef.current = window.setTimeout(tick, 10);
  };

  const executeFormationSimulation = () => {
    if (anyRunning) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;

    const runner = createFormationBalanceRunner(100, 5);
    setActiveTab('balance');
    setBalanceView('formations');
    setFormationReport(null);
    setWasCancelled(false);
    setCopiedTable(false);
    setIsSimulatingBalance(true);
    setSimProgress({
      mode: 'formations',
      pct: 0,
      done: 0,
      total: runner.totalRuns,
      botId: null,
      formation: runner.getCurrentFormation(),
      label: '',
    });

    const tick = () => {
      if (runTokenRef.current !== token) return;
      runner.runNextBatch();
      if (runTokenRef.current !== token) return;

      if (!runner.isDone()) {
        setSimProgress({
          mode: 'formations',
          pct: runner.getProgressPct(),
          done: runner.getCompletedRuns(),
          total: runner.totalRuns,
          botId: null,
          formation: runner.getCurrentFormation(),
          label: '',
        });
        timerRef.current = window.setTimeout(tick, 0);
      } else {
        setFormationReport(runner.finalize(uiLang));
        setSimProgress(null);
        setIsSimulatingBalance(false);
        timerRef.current = null;
      }
    };

    timerRef.current = window.setTimeout(tick, 10);
  };

  const activeTextTable = useMemo(() => {
    if (balanceView === 'formations' && formationReport) {
      return formatFormationBalanceTextTable(formationReport, uiLang);
    }
    if (balanceView === 'archetypes' && archetypeReport) {
      return formatArchetypeBalanceTextTable(archetypeReport, uiLang);
    }
    if (balanceView === 'general' && balanceReport) {
      return balanceReport.textTable;
    }
    if (archetypeReport) {
      return formatArchetypeBalanceTextTable(archetypeReport, uiLang);
    }
    if (balanceReport) {
      return balanceReport.textTable;
    }
    return '';
  }, [archetypeReport, balanceReport, formationReport, balanceView, uiLang]);

  const handleCopyBalanceTable = async () => {
    if (!activeTextTable) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeTextTable);
      } else if (tableRef.current) {
        tableRef.current.select();
        document.execCommand('copy');
      }
      setCopiedTable(true);
      window.setTimeout(() => setCopiedTable(false), 2000);
    } catch {
      if (tableRef.current) {
        tableRef.current.select();
      }
    }
  };

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const totalTimeMs = results.reduce((sum, r) => sum + r.durationMs, 0);

  const visibleResults =
    filter === 'Todos' ? results : results.filter((r) => r.category === filter);

  const currentBotDisplay =
    simProgress?.botId ? BOT_DISPLAY_NAMES[uiLang][simProgress.botId] : '—';
  const currentFormationDisplay = simProgress?.formation ?? '—';

  const headerSubtitle = isSimulatingBalance
    ? simProgress?.mode === 'formations'
      ? t.simulatingFormationsHeader(
          currentFormationDisplay,
          simProgress.done,
          simProgress.total,
          simProgress.pct
        )
      : simProgress?.mode === 'archetypes'
      ? t.simulatingArchetypesHeader(
          currentBotDisplay,
          simProgress.done,
          simProgress.total,
          simProgress.pct
        )
      : t.simulatingGeneralHeader(simProgress?.label ?? '')
    : isRunning
      ? t.runningTestOf(currentTestIndex, testCases.length)
      : t.headerSummary(testCases.length, runCount, totalTimeMs.toFixed(2));

  const effectiveView: BalanceViewMode =
    balanceView === 'formations'
      ? 'formations'
      : balanceView === 'archetypes' && !archetypeReport && balanceReport
      ? 'general'
      : balanceView === 'general' && !balanceReport && archetypeReport
        ? 'archetypes'
        : balanceView;

  return (
    <section
      aria-label={t.consoleAria}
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
                {t.title}
              </h2>
              <p className="text-[11px] sm:text-xs text-emerald-200/80 mt-0.5 font-mono-tabular truncate">
                {headerSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex rounded-xl bg-slate-900/80 border border-white/15 p-0.5"
            >
              {(['es', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setUiLang(code)}
                  className={`px-2 py-1 text-[10px] sm:text-[11px] font-bold uppercase rounded-lg cursor-pointer transition-colors ${
                    uiLang === code
                      ? 'bg-[#00f0ff] text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={t.closeAria}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-900/80 border border-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('tests')}
              className={`px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                activeTab === 'tests' ? 'arcade-btn-gold' : 'arcade-btn-slate'
              }`}
            >
              {t.tabTests} ({passedCount}/{results.length || testCases.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('balance')}
              className={`px-2.5 py-1 text-[11px] sm:text-xs font-semibold rounded-lg cursor-pointer transition-colors ${
                activeTab === 'balance' ? 'arcade-btn-gold' : 'arcade-btn-slate'
              }`}
            >
              {t.tabBalance}
            </button>
            {activeTab === 'tests' && failedCount > 0 && (
              <span className="text-[11px] font-mono-tabular text-[#ff6b6b] font-bold ml-1">
                {failedCount} {t.failedLabel}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={executeArchetypeSimulation}
              disabled={anyRunning}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold rounded-xl transition-transform whitespace-nowrap shrink-0 ${
                anyRunning
                  ? 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed'
                  : 'arcade-btn-gold cursor-pointer'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              {isSimulatingBalance && simProgress?.mode === 'archetypes'
                ? t.btnSimulating
                : t.btnRunArchetypes}
            </button>

            <button
              type="button"
              onClick={executeFormationSimulation}
              disabled={anyRunning}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold rounded-xl transition-transform whitespace-nowrap shrink-0 ${
                anyRunning
                  ? 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed'
                  : 'arcade-btn-gold cursor-pointer'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              {isSimulatingBalance && simProgress?.mode === 'formations'
                ? t.btnSimulating
                : t.btnRunFormations}
            </button>
            <button
              type="button"
              onClick={executeBalanceSimulation}
              disabled={anyRunning}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold rounded-xl transition-transform whitespace-nowrap shrink-0 ${
                anyRunning
                  ? 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed'
                  : 'arcade-btn-slate cursor-pointer'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              {isSimulatingBalance && simProgress?.mode === 'general'
                ? t.btnSimulating
                : t.btnRunGeneral}
            </button>

            <button
              type="button"
              onClick={executeSuite}
              disabled={anyRunning}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-bold rounded-xl transition-transform whitespace-nowrap shrink-0 ${
                anyRunning
                  ? 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed'
                  : 'arcade-btn-emerald cursor-pointer'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              {isRunning
                ? t.runningTestOf(currentTestIndex, testCases.length)
                : t.btnRunTests}
            </button>
          </div>
        </div>

        {onLaunchMutatorTest && (
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
            <label
              htmlFor="mutator-test-select"
              className="text-[11px] font-mono-tabular font-bold uppercase tracking-wide text-amber-300 shrink-0"
            >
              {t.mutatorSelectorLabel}:
            </label>
            <select
              id="mutator-test-select"
              value={selectedTestMutator}
              onChange={(e) =>
                setSelectedTestMutator(e.target.value as DailyModifierId)
              }
              className="flex-1 min-w-[180px] rounded-lg bg-slate-900/90 border border-white/20 px-2.5 py-1.5 text-xs text-white font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
            >
              {DAILY_MUTATORS.map((mut) => {
                const modId = mut.id as DailyModifierId;
                const label = pickLocalizedText(mut.titulo, uiLang);
                return (
                  <option key={mut.id} value={modId}>
                    {label}
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              onClick={() => onLaunchMutatorTest(selectedTestMutator)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl arcade-btn-gold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              {t.btnLaunchMutator}
            </button>
          </div>
        )}
      </div>

      {activeTab === 'tests' ? (
        <>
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
                {CATEGORY_LABELS[uiLang][cat]}
              </button>
            ))}
          </div>

          {/* Tabla de Resultados con scroll interno */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-white/10">
            {visibleResults.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs font-mono-tabular text-slate-400">
                {isRunning
                  ? t.runningTestOf(currentTestIndex, testCases.length)
                  : results.length === 0
                    ? t.promptRunTests(testCases.length)
                    : t.noCategoryResults}
              </div>
            ) : (
              visibleResults.map((test) => (
                <div
                  key={test.id}
                  className={`px-3 py-2.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 min-w-0 ${
                    test.passed
                      ? 'hover:bg-white/[0.03]'
                      : 'bg-rose-950/35 hover:bg-rose-950/45'
                  }`}
                >
                  <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                    {test.passed ? (
                      <CheckCircle2
                        className="w-4 h-4 text-[#34d399] shrink-0 mt-0.5"
                        aria-label={t.passedAria}
                      />
                    ) : (
                      <XCircle
                        className="w-4 h-4 text-[#ff6b6b] shrink-0 mt-0.5"
                        aria-label={t.failedAria}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                        <span className="text-[11px] sm:text-xs font-mono-tabular font-bold text-[#00f0ff]">
                          {CATEGORY_LABELS[uiLang][test.category]}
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
                    <span
                      className={
                        test.passed
                          ? 'text-[#34d399] font-bold'
                          : 'text-[#ff6b6b] font-bold'
                      }
                    >
                      {test.passed ? t.okBadge : t.errBadge}
                    </span>
                    <span className="text-slate-400">
                      {test.durationMs.toFixed(2)} ms
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-5 gap-3 overflow-hidden">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-300 font-mono-tabular">
              {isSimulatingBalance && simProgress
                ? simProgress.mode === 'formations'
                  ? t.simulatingFormationsHeader(
                      currentFormationDisplay,
                      simProgress.done,
                      simProgress.total,
                      simProgress.pct
                    )
                  : simProgress.mode === 'archetypes'
                  ? t.simulatingArchetypesHeader(
                      currentBotDisplay,
                      simProgress.done,
                      simProgress.total,
                      simProgress.pct
                    )
                  : t.simulatingGeneralHeader(simProgress.label)
                : effectiveView === 'formations' && formationReport
                  ? t.formationSummaryLine(
                      formationReport.runsPerFormation,
                      formationReport.totalRuns,
                      formationReport.durationMs.toFixed(0)
                    )
                : effectiveView === 'archetypes' && archetypeReport
                  ? t.archetypeSummaryLine(
                      archetypeReport.runsPerBot,
                      archetypeReport.totalRuns,
                      archetypeReport.durationMs.toFixed(0)
                    )
                  : balanceReport
                    ? t.generalSummaryLine(
                        balanceReport.runsPerStrategy,
                        balanceReport.variantSweepRuns,
                        balanceReport.durationMs.toFixed(0)
                      )
                    : wasCancelled
                      ? t.cancelledNotice
                      : t.balancePrompt}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isSimulatingBalance &&
                [formationReport, archetypeReport, balanceReport].filter(Boolean)
                  .length >= 2 && (
                  <div className="inline-flex rounded-xl bg-slate-900/80 border border-white/15 p-0.5">
                    {formationReport && (
                      <button
                        type="button"
                        onClick={() => setBalanceView('formations')}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg cursor-pointer transition-colors ${
                          effectiveView === 'formations'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {t.viewFormations}
                      </button>
                    )}
                    {archetypeReport && (
                      <button
                        type="button"
                        onClick={() => setBalanceView('archetypes')}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg cursor-pointer transition-colors ${
                          effectiveView === 'archetypes'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {t.viewArchetypes}
                      </button>
                    )}
                    {balanceReport && (
                      <button
                        type="button"
                        onClick={() => setBalanceView('general')}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg cursor-pointer transition-colors ${
                          effectiveView === 'general'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {t.viewGeneral}
                      </button>
                    )}
                  </div>
                )}

              {isSimulatingBalance && (
                <button
                  type="button"
                  onClick={cancelActiveSimulation}
                  aria-label={t.btnCancelAria}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white border border-rose-300/30 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                >
                  <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                  <span>{t.btnCancel}</span>
                </button>
              )}

              {!isSimulatingBalance && activeTextTable && (
                <button
                  type="button"
                  onClick={() => void handleCopyBalanceTable()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl arcade-btn-slate cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {copiedTable ? (
                    <>
                      <Check
                        className="w-3.5 h-3.5 text-[#34d399]"
                        aria-hidden="true"
                      />
                      <span>{t.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t.copyTable}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {isSimulatingBalance && simProgress ? (
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-4 bg-black/30 rounded-xl border border-white/10 p-6 text-center">
              <div className="w-full max-w-md space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-tabular text-amber-200">
                  <span>
                    {simProgress.mode === 'formations'
                      ? currentFormationDisplay
                      : simProgress.mode === 'archetypes'
                        ? currentBotDisplay
                        : simProgress.label}
                  </span>
                  <span>
                    {t.progressLabel(
                      simProgress.done,
                      simProgress.total,
                      simProgress.pct
                    )}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={simProgress.pct}
                  className="w-full h-3 rounded-full bg-slate-900 border border-white/15 overflow-hidden"
                >
                  <div
                    className="h-full bg-gradient-to-r from-[#00f0ff] via-emerald-400 to-amber-400 transition-[width] duration-150"
                    style={{ width: `${Math.max(2, simProgress.pct)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={cancelActiveSimulation}
                aria-label={t.btnCancelAria}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-500 text-white border border-rose-300/30 cursor-pointer transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>{t.btnCancel}</span>
              </button>
            </div>
          ) : activeTextTable ? (
            <textarea
              ref={tableRef}
              readOnly
              aria-label={t.tableAria}
              value={activeTextTable}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-h-0 w-full p-3 rounded-xl bg-slate-950/90 border border-white/15 text-[11px] sm:text-xs font-mono-tabular text-emerald-100 leading-relaxed resize-none overflow-auto whitespace-pre focus:outline-none focus:border-[#00f0ff]"
            />
          ) : (
            <div className="flex-1 min-h-0 flex items-center justify-center text-xs font-mono-tabular text-slate-400 bg-black/25 rounded-xl border border-white/10 p-6 text-center">
              {wasCancelled ? t.cancelledNotice : t.balancePrompt}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
