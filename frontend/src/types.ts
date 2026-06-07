export interface ModelInfo {
  id: string;
  label: string;
  provider: 'anthropic' | 'openai';
}

export const AVAILABLE_MODELS: ModelInfo[] = [
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5', provider: 'anthropic' },
  { id: 'claude-sonnet-4-20250514', label: 'Sonnet 4', provider: 'anthropic' },
  { id: 'claude-opus-4-20250514', label: 'Opus 4', provider: 'anthropic' },
  { id: 'gpt-4o', label: 'GPT-4o', provider: 'openai' },
  { id: 'gpt-4o-mini', label: 'GPT-4o mini', provider: 'openai' },
];

export type ResultStatus = 'idle' | 'loading' | 'success' | 'error';

export interface ResultState {
  status: ResultStatus;
  text: string;
  latency: number;
  inputTokens: number;
  outputTokens: number;
  score: number | null;
  reason: string | null;
  error: string | null;
}

export interface RunApiResult {
  modelId: string;
  text: string;
  latency: number;
  inputTokens: number;
  outputTokens: number;
  error?: string;
}

export interface ScoreApiResult {
  score: number;
  reason: string;
}

export interface ExportPayload {
  prompt: string;
  timestamp: string;
  models: string[];
  results: Record<string, ResultState>;
  estimatedCost: number;
}

export interface PricingEntry {
  inputPerMillion: number;
  outputPerMillion: number;
}

/** Public pricing per 1M tokens (USD) — update as providers change rates */
export const PRICING: Record<string, PricingEntry> = {
  'claude-haiku-4-5-20251001': { inputPerMillion: 0.8, outputPerMillion: 4.0 },
  'claude-sonnet-4-20250514': { inputPerMillion: 3.0, outputPerMillion: 15.0 },
  'claude-opus-4-20250514': { inputPerMillion: 15.0, outputPerMillion: 75.0 },
  'gpt-4o': { inputPerMillion: 2.5, outputPerMillion: 10.0 },
  'gpt-4o-mini': { inputPerMillion: 0.15, outputPerMillion: 0.6 },
};

export function getModelInfo(modelId: string): ModelInfo | undefined {
  return AVAILABLE_MODELS.find((m) => m.id === modelId);
}

export function estimateCost(
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing = PRICING[modelId];
  if (!pricing) return 0;
  return (
    (inputTokens / 1_000_000) * pricing.inputPerMillion +
    (outputTokens / 1_000_000) * pricing.outputPerMillion
  );
}
