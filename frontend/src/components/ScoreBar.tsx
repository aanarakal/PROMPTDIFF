interface ScoreBarProps {
  score: number | null;
  reason: string | null;
  loading: boolean;
}

export function ScoreBar({ score, reason, loading }: ScoreBarProps) {
  const widthPercent = score !== null ? (score / 10) * 100 : 0;

  const barColor =
    score === null
      ? 'bg-slate-300 dark:bg-slate-600'
      : score >= 8
        ? 'bg-emerald-500'
        : score >= 5
          ? 'bg-amber-500'
          : 'bg-red-500';

  if (loading) {
    return (
      <div className="space-y-2">
        <div className="h-2 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-500 dark:text-slate-400">
          Quality Score
        </span>
        <span className="font-semibold tabular-nums">
          {score !== null ? `${score}/10` : '—'}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${barColor}`}
          style={{ width: `${widthPercent}%` }}
        />
      </div>
      {reason && (
        <p className="animate-fade-in text-xs text-slate-500 dark:text-slate-400">
          {reason}
        </p>
      )}
    </div>
  );
}
