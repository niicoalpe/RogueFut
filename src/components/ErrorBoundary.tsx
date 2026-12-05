import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { en } from '../i18n/en';
import { es } from '../i18n/es';
import { detectInitialLanguage } from '../i18n/format';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

function resolveFallbackLang(): 'es' | 'en' {
  if (typeof document !== 'undefined') {
    const htmlLang = document.documentElement?.lang?.toLowerCase() ?? '';
    if (htmlLang.startsWith('en')) return 'en';
    if (htmlLang.startsWith('es')) return 'es';
  }
  try {
    return detectInitialLanguage();
  } catch {
    return 'es';
  }
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[RogueFut ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = resolveFallbackLang();
    const dict = lang === 'en' ? en : es;
    const errorMessage = this.state.error?.message?.trim();

    return (
      <div
        role="alert"
        className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-gradient-to-b from-[#0b3d22] via-[#072916] to-[#041a0d] text-slate-100"
      >
        <div className="w-full max-w-md rounded-3xl border-2 border-[#ffd700]/35 bg-black/60 backdrop-blur-md p-6 shadow-[0_20px_50px_rgba(0,0,0,0.85)] space-y-5 text-center">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-mono-tabular font-extrabold uppercase tracking-widest text-[#ffd700]">
              {dict['errorBoundary.badge']}
            </div>
            <h1 className="font-display text-2xl font-black text-white leading-tight">
              {dict['errorBoundary.title']}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {dict['errorBoundary.description']}
            </p>
          </div>

          <button
            type="button"
            onClick={this.handleReload}
            className="arcade-btn-gold w-full min-h-[46px] px-5 py-2.5 rounded-2xl text-sm font-extrabold cursor-pointer flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00f0ff]"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{dict['errorBoundary.reloadCta']}</span>
          </button>

          {errorMessage && (
            <details className="text-left rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2">
              <summary className="text-[11px] font-mono-tabular font-semibold text-slate-400 cursor-pointer select-none">
                {dict['errorBoundary.detailsLabel']}
              </summary>
              <pre className="mt-2 text-[11px] font-mono-tabular text-rose-300/90 whitespace-pre-wrap break-words">
                {errorMessage}
              </pre>
            </details>
          )}
        </div>
      </div>
    );
  }
}
