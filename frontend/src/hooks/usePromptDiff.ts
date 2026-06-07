import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  ResultState,
  RunApiResult,
  ScoreApiResult,
  estimateCost,
} from '../types';

const HISTORY_KEY = 'promptdiff-history';
const MAX_HISTORY = 10;

interface PromptDiffState {
  selectedModels: Set<string>;
  isRunning: boolean;
  results: Map<string, ResultState>;
  promptHistory: string[];
  currentPrompt: string;
  allScoresReady: boolean;
  estimatedCost: number;
}

type Action =
  | { type: 'TOGGLE_MODEL'; modelId: string }
  | { type: 'SET_PROMPT'; prompt: string }
  | { type: 'START_RUN'; modelIds: string[] }
  | { type: 'SET_RUN_RESULT'; modelId: string; result: RunApiResult }
  | { type: 'SET_SCORE'; modelId: string; score: number; reason: string }
  | { type: 'SET_SCORE_ERROR'; modelId: string }
  | { type: 'FINISH_RUN' }
  | { type: 'LOAD_HISTORY'; history: string[] }
  | { type: 'ADD_TO_HISTORY'; prompt: string };

function createInitialResult(status: ResultState['status']): ResultState {
  return {
    status,
    text: '',
    latency: 0,
    inputTokens: 0,
    outputTokens: 0,
    score: null,
    reason: null,
    error: null,
  };
}

function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function saveHistory(history: string[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
}

function reducer(state: PromptDiffState, action: Action): PromptDiffState {
  switch (action.type) {
    case 'TOGGLE_MODEL': {
      const next = new Set(state.selectedModels);
      if (next.has(action.modelId)) {
        if (next.size <= 2) return state;
        next.delete(action.modelId);
      } else {
        next.add(action.modelId);
      }
      return { ...state, selectedModels: next };
    }

    case 'SET_PROMPT':
      return { ...state, currentPrompt: action.prompt };

    case 'START_RUN': {
      const results = new Map<string, ResultState>();
      for (const id of action.modelIds) {
        results.set(id, createInitialResult('loading'));
      }
      return {
        ...state,
        isRunning: true,
        results,
        allScoresReady: false,
        estimatedCost: 0,
      };
    }

    case 'SET_RUN_RESULT': {
      const results = new Map(state.results);
      const { modelId, result } = action;

      if (result.error) {
        results.set(modelId, {
          ...createInitialResult('error'),
          error: result.error,
          latency: result.latency,
        });
      } else {
        results.set(modelId, {
          status: 'success',
          text: result.text,
          latency: result.latency,
          inputTokens: result.inputTokens,
          outputTokens: result.outputTokens,
          score: null,
          reason: null,
          error: null,
        });
      }

      return { ...state, results };
    }

    case 'SET_SCORE': {
      const results = new Map(state.results);
      const existing = results.get(action.modelId);
      if (existing) {
        results.set(action.modelId, {
          ...existing,
          score: action.score,
          reason: action.reason,
        });
      }

      let estimatedCost = 0;
      for (const [id, r] of results) {
        if (r.status === 'success') {
          estimatedCost += estimateCost(id, r.inputTokens, r.outputTokens);
        }
      }

      const allScoresReady = [...results.values()]
        .filter((r) => r.status === 'success')
        .every((r) => r.score !== null);

      return { ...state, results, estimatedCost, allScoresReady };
    }

    case 'SET_SCORE_ERROR': {
      const results = new Map(state.results);
      const existing = results.get(action.modelId);
      if (existing) {
        results.set(action.modelId, {
          ...existing,
          score: null,
          reason: 'Score unavailable',
        });
      }

      const allScoresReady = [...results.values()]
        .filter((r) => r.status === 'success')
        .every((r) => r.reason !== null);

      return { ...state, results, allScoresReady };
    }

    case 'FINISH_RUN':
      return { ...state, isRunning: false };

    case 'LOAD_HISTORY':
      return { ...state, promptHistory: action.history };

    case 'ADD_TO_HISTORY': {
      const filtered = state.promptHistory.filter((p) => p !== action.prompt);
      const history = [action.prompt, ...filtered].slice(0, MAX_HISTORY);
      saveHistory(history);
      return { ...state, promptHistory: history };
    }

    default:
      return state;
  }
}

const DEFAULT_MODELS = [
  'claude-haiku-4-5-20251001',
  'claude-sonnet-4-20250514',
];

export function usePromptDiff(onError?: (message: string) => void) {
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const [state, dispatch] = useReducer(reducer, {
    selectedModels: new Set(DEFAULT_MODELS),
    isRunning: false,
    results: new Map(),
    promptHistory: [],
    currentPrompt: '',
    allScoresReady: false,
    estimatedCost: 0,
  });

  useEffect(() => {
    dispatch({ type: 'LOAD_HISTORY', history: loadHistory() });
  }, []);

  const toggleModel = useCallback((modelId: string) => {
    dispatch({ type: 'TOGGLE_MODEL', modelId });
  }, []);

  const setPrompt = useCallback((prompt: string) => {
    dispatch({ type: 'SET_PROMPT', prompt });
  }, []);

  const runDiff = useCallback(
    async (prompt: string) => {
      const trimmed = prompt.trim();
      if (!trimmed || state.isRunning) return;

      const modelIds = [...state.selectedModels];
      dispatch({ type: 'START_RUN', modelIds });
      dispatch({ type: 'ADD_TO_HISTORY', prompt: trimmed });

      try {
        const runRes = await fetch('/api/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: trimmed, models: modelIds }),
        });

        if (!runRes.ok) {
          throw new Error(`Run failed: ${runRes.statusText}`);
        }

        const { results: runResults } = (await runRes.json()) as {
          results: RunApiResult[];
        };

        for (const result of runResults) {
          dispatch({ type: 'SET_RUN_RESULT', modelId: result.modelId, result });
        }

        const scoreTasks = runResults
          .filter((r) => !r.error && r.text)
          .map(async (result) => {
            try {
              const scoreRes = await fetch('/api/score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  prompt: trimmed,
                  output: result.text,
                }),
              });

              if (!scoreRes.ok) {
                dispatch({ type: 'SET_SCORE_ERROR', modelId: result.modelId });
                return;
              }

              const scoreData = (await scoreRes.json()) as ScoreApiResult;
              dispatch({
                type: 'SET_SCORE',
                modelId: result.modelId,
                score: scoreData.score,
                reason: scoreData.reason,
              });
            } catch {
              dispatch({ type: 'SET_SCORE_ERROR', modelId: result.modelId });
            }
          });

        await Promise.allSettled(scoreTasks);
      } catch (err) {
        onErrorRef.current?.(
          err instanceof Error ? err.message : 'Network error occurred'
        );
      } finally {
        dispatch({ type: 'FINISH_RUN' });
      }
    },
    [state.isRunning, state.selectedModels]
  );

  const winnerModelId = (() => {
    if (!state.allScoresReady) return null;
    let best: string | null = null;
    let bestScore = -1;
    for (const [id, result] of state.results) {
      if (result.score !== null && result.score > bestScore) {
        bestScore = result.score;
        best = id;
      }
    }
    return best;
  })();

  return {
    selectedModels: state.selectedModels,
    isRunning: state.isRunning,
    results: state.results,
    promptHistory: state.promptHistory,
    currentPrompt: state.currentPrompt,
    allScoresReady: state.allScoresReady,
    estimatedCost: state.estimatedCost,
    winnerModelId,
    toggleModel,
    setPrompt,
    runDiff,
  };
}
