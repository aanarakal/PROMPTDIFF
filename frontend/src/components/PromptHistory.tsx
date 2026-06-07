interface PromptHistoryProps {
  history: string[];
  onSelect: (prompt: string) => void;
  disabled: boolean;
}

export function PromptHistory({ history, onSelect, disabled }: PromptHistoryProps) {
  if (history.length === 0) {
    return (
      <aside className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h2 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
          Prompt History
        </h2>
        <p className="text-xs text-slate-400">No prompts yet. Run a diff to get started.</p>
      </aside>
    );
  }

  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
      <h2 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
        Prompt History
      </h2>
      <ul className="space-y-2">
        {history.map((prompt, i) => (
          <li key={`${i}-${prompt.slice(0, 20)}`}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onSelect(prompt)}
              className="w-full rounded-lg border border-transparent px-2 py-2 text-left text-xs text-slate-600 transition hover:border-slate-200 hover:bg-slate-50 disabled:opacity-50 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:bg-slate-800"
            >
              <span className="line-clamp-2 font-mono">{prompt}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
