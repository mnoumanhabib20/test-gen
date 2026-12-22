import {
  ArrowRight,
  Cloud,
  FileSpreadsheet,
  FileText,
  Languages,
  Layers,
  LogIn,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';

interface SignedOutLandingProps {
  onOpenAuth: (mode?: 'login' | 'signup') => void;
  onContinueGuest: () => void;
  notice: string | null;
}

export function SignedOutLanding({
  onOpenAuth,
  onContinueGuest,
  notice,
}: SignedOutLandingProps) {
  return (
    <div className="relative z-10 flex h-dvh w-full flex-col overflow-hidden">
      {/* Fixed Slim Top Header */}
      <header className="water-glass-bar flex h-14 shrink-0 items-center justify-between border-b px-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm"
            aria-hidden="true"
          >
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="font-display text-[15px] font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            Clarity Test
          </span>
        </div>

        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
          <span className="whitespace-nowrap">Nursery to BS</span>
          <span className="whitespace-nowrap">English &amp; Urdu RTL</span>
          <span className="whitespace-nowrap">PDF · Word · Excel</span>
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onContinueGuest}
            className="hidden sm:inline-block text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer"
          >
            Guest Mode
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="water-btn-primary inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <span>Login</span>
          </button>
        </div>
      </header>

      {/* Fixed Non-Scrollable Center Workspace */}
      <main className="flex flex-1 items-center justify-center px-4 py-4 sm:px-8 min-h-0">
        <section className="water-glass animate-glass-rise grid w-full max-w-5xl overflow-hidden rounded-2xl lg:grid-cols-12">
          {/* Left Primary Auth & Value Column */}
          <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-7 lg:p-11">
            <div>
              <p className="text-xs font-semibold text-sky-700 tracking-wide">
                Assessment Workspace
              </p>
              <h1 className="mt-2.5 font-display text-[clamp(1.75rem,3vw,2.65rem)] font-semibold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]">
                Create print-ready exams from any book, Nursery to BS.
              </h1>
              <p className="mt-3.5 max-w-lg text-[13.5px] sm:text-sm leading-relaxed text-slate-600">
                Upload textbook photos, kids&apos; figure worksheets, PDFs, or notes. Clarity Test adapts difficulty automatically by class level—from playful tracing and counting papers to university exams.
              </p>
            </div>

            <div className="mt-7">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="water-btn-primary inline-flex h-[42px] items-center gap-2 rounded-[10px] px-5 text-[13.5px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  <span>Login / Sign up</span>
                </button>

                <button
                  type="button"
                  onClick={onContinueGuest}
                  className="water-btn-ghost inline-flex h-[42px] items-center gap-1.5 rounded-[10px] px-4 text-[13.5px] font-semibold text-slate-800 whitespace-nowrap cursor-pointer"
                >
                  <span>Visit in Guest Mode</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 flex items-start gap-2 text-[11.5px] leading-relaxed text-slate-500">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span>
                  Sign in with Email or Google. Connect Drive anytime to archive exams in your{' '}
                  <span className="font-mono text-slate-700">AI_Test_Generator_Tests</span> folder.
                </span>
              </div>

              {notice ? (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-amber-300/90 bg-amber-50/90 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900"
                >
                  {notice}
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Executive Workflow Panel */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between border-l border-slate-900/[0.06] bg-white/35 p-9">
            <div>
              <div className="flex items-center justify-between border-b border-slate-900/[0.06] pb-3.5">
                <span className="text-xs font-semibold text-slate-800">
                  Workflow Pipeline
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  3 Stages
                </span>
              </div>

              <ol className="divide-y divide-slate-900/[0.05]">
                <li className="flex items-start gap-3.5 py-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/90 border border-slate-900/[0.07] text-sky-700 shadow-xs">
                    <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-[13px] font-semibold text-slate-900">
                      01. Books, Figures &amp; Notes
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Reads PDFs, textbook chapters, and kids&apos; picture or activity pages automatically.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5 py-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/90 border border-slate-900/[0.07] text-sky-700 shadow-xs">
                    <Languages className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-[13px] font-semibold text-slate-900">
                      02. Nursery to BS Calibration
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Adapts difficulty, vocabulary, marks, and question lengths to match the selected grade.
                    </p>
                  </div>
                </li>

                <li className="flex items-start gap-3.5 py-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/90 border border-slate-900/[0.07] text-sky-700 shadow-xs">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-[13px] font-semibold text-slate-900">
                      03. Print, Export &amp; Archive
                    </h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      Edit inline, print activity boxes cleanly, and export PDF, Word, or Excel copies.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-900/[0.06] pt-4 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[11px]">PDF · DOCX · XLSX</span>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Cloud className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[11px]">EN · اردو RTL</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Fixed Minimal Footer */}
      <footer className="flex h-10 shrink-0 items-center justify-between px-5 sm:px-8 text-[11px] text-slate-500">
        <span>Clarity Test</span>
        <span>Email &amp; Google Auth · Guest Mode · Drive archive</span>
      </footer>
    </div>
  );
}
