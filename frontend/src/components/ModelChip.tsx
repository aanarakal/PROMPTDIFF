import { ModelInfo } from '../types';

interface ModelChipProps {
  model: ModelInfo;
  selected: boolean;
  disabled: boolean;
  onToggle: (modelId: string) => void;
}

export function ModelChip({ model, selected, disabled, onToggle }: ModelChipProps) {
  const providerColors = {
    anthropic: selected
      ? 'bg-orange-600 text-white border-orange-600'
      : 'border-orange-300 text-orange-700 hover:border-orange-400 dark:border-orange-700 dark:text-orange-300',
    openai: selected
      ? 'bg-emerald-600 text-white border-emerald-600'
      : 'border-emerald-300 text-emerald-700 hover:border-emerald-400 dark:border-emerald-700 dark:text-emerald-300',
  };

  return (
    <button
      type="button"
      onClick={() => onToggle(model.id)}
      disabled={disabled && selected}
      className={`
        inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium
        transition-all duration-150 disabled:cursor-not-allowed disabled:opacity-60
        ${selected ? providerColors[model.provider] : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'}
      `}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          model.provider === 'anthropic' ? 'bg-orange-400' : 'bg-emerald-400'
        }`}
      />
      {model.label}
    </button>
  );
}
