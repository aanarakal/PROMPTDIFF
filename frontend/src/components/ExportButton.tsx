import { ExportPayload, ResultState } from '../types';

interface ExportButtonProps {
  prompt: string;
  selectedModels: Set<string>;
  results: Map<string, ResultState>;
  estimatedCost: number;
  disabled: boolean;
}

export function ExportButton({
  prompt,
  selectedModels,
  results,
  estimatedCost,
  disabled,
}: ExportButtonProps) {
  const handleExport = () => {
    const resultsObj: Record<string, ResultState> = {};
    for (const [id, state] of results) {
      resultsObj[id] = state;
    }

    const payload: ExportPayload = {
      prompt,
      timestamp: new Date().toISOString(),
      models: [...selectedModels],
      results: resultsObj,
      estimatedCost,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `promptdiff-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasResults = [...results.values()].some(
    (r) => r.status === 'success' || r.status === 'error'
  );

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={disabled || !hasResults}
      className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
    >
      Export JSON
    </button>
  );
}
