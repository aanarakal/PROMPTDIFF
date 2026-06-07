import { useCallback, useEffect, useRef, useState } from 'react';
import { AVAILABLE_MODELS } from './types';
import { usePromptDiff } from './hooks/usePromptDiff';
import { ModelChip } from './components/ModelChip';
import { ResultCard } from './components/ResultCard';
import { PromptHistory } from './components/PromptHistory';
import { ExportButton } from './components/ExportButton';
import { Toast } from './components/Toast';

function DarkModeToggle() {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      localStorage.getItem('promptdiff-dark') === 'true' ||
      (!localStorage.getItem('promptdiff-dark') &&
        window.matchMedia('(prefers-color-scheme: dark)').matches)
    );
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('promptdiff-dark', String(dark));
  }, [dark]);

  return (
    <button
      type="button"
      onClick={() => setDark((d) => !d)}
      className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
      aria-label="Toggle dark mode"
    >
      {dark ? (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
    </button>
  );
}

export default function App() {
  const [toast, setToast] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const showError = useCallback((message: string) => {
    setToast(message);
  }, []);

  const {
    selectedModels,
    isRunning,
    results,
    promptHistory,
    currentPrompt,
    allScoresReady,
    estimatedCost,
    winnerModelId,
    toggleModel,
    setPrompt,
    runDiff,
  } = usePromptDiff(showError);

  const autoResize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 400)}px`;
  }, []);

  useEffect(() => {
    autoResize();
  }, [currentPrompt, autoResize]);

  const handleRun = useCallback(() => {
    runDiff(currentPrompt);
  }, [runDiff, currentPrompt]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRun();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleRun]);

  const handleHistorySelect = (prompt: string) => {
    setPrompt(prompt);
    runDiff(prompt);
  };

  const resultModelIds = [...results.keys()];
  const enableDiff = selectedModels.size === 2;

  const getCompareText = (modelId: string): string | undefined => {
    if (!enableDiff || resultModelIds.length !== 2) return undefined;
    const otherId = resultModelIds.find((id) => id !== modelId);
    if (!otherId) return undefined;
    return results.get(otherId)?.text;
  };

  return (
    <div className="min-h-screen">
      <Toast message={toast} onDismiss={() => setToast(null)} />

      <header className="border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-xl font-bold tracking-tight">PromptDiff</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Compare AI model outputs side by side
            </p>
          </div>
          <DarkModeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
          <div className="space-y-5">
            <div>
              <label htmlFor="prompt" className="mb-2 block text-sm font-medium">
                Prompt
              </label>
              <textarea
                id="prompt"
                ref={textareaRef}
                value={currentPrompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Enter your prompt here…"
                rows={4}
                className="w-full resize-none rounded-xl border border-slate-200 bg-white p-4 font-mono text-sm leading-relaxed shadow-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 dark:border-slate-700 dark:bg-slate-900 dark:focus:border-indigo-500"
              />
              <p className="mt-1 text-xs text-slate-400">
                <kbd className="rounded border border-slate-200 px-1 dark:border-slate-600">⌘</kbd>
                {' + '}
                <kbd className="rounded border border-slate-200 px-1 dark:border-slate-600">Enter</kbd>
                {' to run'}
              </p>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">
                Models
                <span className="ml-2 text-xs font-normal text-slate-400">
                  (min 2 selected)
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_MODELS.map((model) => (
                  <ModelChip
                    key={model.id}
                    model={model}
                    selected={selectedModels.has(model.id)}
                    disabled={isRunning}
                    onToggle={toggleModel}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRun}
                disabled={isRunning || !currentPrompt.trim() || selectedModels.size < 2}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isRunning && (
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                )}
                {isRunning ? 'Running…' : 'Run Diff'}
              </button>

              <ExportButton
                prompt={currentPrompt}
                selectedModels={selectedModels}
                results={results}
                estimatedCost={estimatedCost}
                disabled={isRunning}
              />

              {estimatedCost > 0 && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Est. cost: <strong>${estimatedCost.toFixed(4)}</strong>
                </span>
              )}
            </div>

            {resultModelIds.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {resultModelIds.map((modelId) => (
                  <ResultCard
                    key={modelId}
                    modelId={modelId}
                    result={results.get(modelId)!}
                    isWinner={modelId === winnerModelId}
                    showWinner={allScoresReady}
                    compareText={getCompareText(modelId)}
                    enableDiff={enableDiff}
                  />
                ))}
              </div>
            )}
          </div>

          <PromptHistory
            history={promptHistory}
            onSelect={handleHistorySelect}
            disabled={isRunning}
          />
        </div>
      </main>
    </div>
  );
}
