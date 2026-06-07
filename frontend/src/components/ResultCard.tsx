import { useState } from 'react';
import { ResultState, getModelInfo } from '../types';
import { diffHighlight } from '../utils/diffHighlight';
import { ScoreBar } from './ScoreBar';

interface ResultCardProps {
  modelId: string;
  result: ResultState;
  isWinner: boolean;
  showWinner: boolean;
  compareText?: string;
  enableDiff: boolean;
}

export function ResultCard({
  modelId,
  result,
  isWinner,
  showWinner,
  compareText,
  enableDiff,
}: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const model = getModelInfo(modelId);

  const handleCopy = async () => {
    if (!result.text) return;
    await navigator.clipboard.writeText(result.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const segments =
    enableDiff && compareText && result.text
      ? diffHighlight(result.text, compareText)
      : null;

  const providerBadge =
    model?.provider === 'anthropic'
      ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300'
      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300';

  if (result.status === 'loading') {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="h-5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-5 w-16 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="space-y-2">
          <div className="h-3 w-full animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-3 w-4/6 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="h-2 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
      </div>
    );
  }

  if (result.status === 'error') {
    const isBilling =
      result.error?.toLowerCase().includes('credit balance') ||
      result.error?.toLowerCase().includes('billing');

    return (
      <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950/30">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">{model?.label ?? modelId}</h3>
          <span className={`rounded px-2 py-0.5 text-xs font-medium ${providerBadge}`}>
            {model?.provider ?? 'unknown'}
          </span>
        </div>
        <p className="text-sm text-red-600 dark:text-red-400">
          {result.error ?? 'An error occurred'}
        </p>
        {isBilling && model?.provider === 'anthropic' && (
          <p className="text-xs text-red-500 dark:text-red-400">
            Add credits at{' '}
            <a
              href="https://console.anthropic.com/settings/billing"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              console.anthropic.com
            </a>
            , or deselect Anthropic models and use GPT instead.
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm transition-shadow dark:bg-slate-900 ${
        isWinner && showWinner
          ? 'border-amber-400 ring-2 ring-amber-400/30 dark:border-amber-500'
          : 'border-slate-200 dark:border-slate-700'
      }`}
    >
      {isWinner && showWinner && (
        <span className="absolute -top-2.5 right-3 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-amber-950 shadow">
          Winner
        </span>
      )}

      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">{model?.label ?? modelId}</h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {(result.latency / 1000).toFixed(2)}s · {result.outputTokens.toLocaleString()} output tokens
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded px-2 py-0.5 text-xs font-medium capitalize ${providerBadge}`}>
            {model?.provider ?? 'unknown'}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>

      <div className="scrollbar-thin max-h-[300px] overflow-y-auto rounded-lg border border-slate-100 bg-slate-50 p-3 font-mono text-sm leading-relaxed dark:border-slate-700 dark:bg-slate-800/50">
        {segments ? (
          <p className="whitespace-pre-wrap">
            {segments.map((seg, i) => (
              <span
                key={i}
                className={
                  seg.unique
                    ? 'rounded bg-yellow-200/70 px-0.5 dark:bg-yellow-500/20'
                    : undefined
                }
              >
                {seg.text}
                {i < segments.length - 1 ? ' ' : ''}
              </span>
            ))}
          </p>
        ) : (
          <p className="whitespace-pre-wrap">{result.text}</p>
        )}
      </div>

      <ScoreBar
        score={result.score}
        reason={result.reason}
        loading={result.score === null && result.reason === null}
      />
    </div>
  );
}
