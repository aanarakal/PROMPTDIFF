import '../loadEnv.js';
import { Router, Request, Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { formatApiError } from '../utils/formatApiError.js';

const router = Router();

let anthropic: Anthropic | null = null;
let openai: OpenAI | null = null;

function getAnthropic(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY is not set in backend/.env');
  }
  if (!anthropic) {
    anthropic = new Anthropic({ apiKey });
  }
  return anthropic;
}

function getOpenAI(): OpenAI {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not set in backend/.env');
  }
  if (!openai) {
    openai = new OpenAI({ apiKey });
  }
  return openai;
}

function isAnthropicModel(modelId: string): boolean {
  return modelId.startsWith('claude-');
}

interface RunRequestBody {
  prompt: string;
  models: string[];
}

interface ModelResult {
  modelId: string;
  text: string;
  latency: number;
  inputTokens: number;
  outputTokens: number;
  error?: string;
}

async function runAnthropicModel(
  modelId: string,
  prompt: string
): Promise<ModelResult> {
  const start = performance.now();

  try {
    const client = getAnthropic();
    const response = await client.messages.create({
      model: modelId,
      max_tokens: 4096,
      messages: [{ role: 'user', content: prompt }],
    });

    const text =
      response.content[0]?.type === 'text' ? response.content[0].text : '';

    return {
      modelId,
      text,
      latency: performance.now() - start,
      inputTokens: response.usage.input_tokens,
      outputTokens: response.usage.output_tokens,
    };
  } catch (err) {
    return {
      modelId,
      text: '',
      latency: performance.now() - start,
      inputTokens: 0,
      outputTokens: 0,
      error: formatApiError(err),
    };
  }
}

async function runOpenAIModel(
  modelId: string,
  prompt: string
): Promise<ModelResult> {
  const start = performance.now();

  try {
    const client = getOpenAI();
    const response = await client.chat.completions.create({
      model: modelId,
      messages: [{ role: 'user', content: prompt }],
    });

    const text = response.choices[0]?.message?.content ?? '';

    return {
      modelId,
      text,
      latency: performance.now() - start,
      inputTokens: response.usage?.prompt_tokens ?? 0,
      outputTokens: response.usage?.completion_tokens ?? 0,
    };
  } catch (err) {
    return {
      modelId,
      text: '',
      latency: performance.now() - start,
      inputTokens: 0,
      outputTokens: 0,
      error: formatApiError(err),
    };
  }
}

router.post('/run', async (req: Request, res: Response) => {
  const { prompt, models } = req.body as RunRequestBody;

  if (!prompt || typeof prompt !== 'string') {
    res.status(400).json({ error: 'prompt is required' });
    return;
  }

  if (!Array.isArray(models) || models.length === 0) {
    res.status(400).json({ error: 'models array is required' });
    return;
  }

  const tasks = models.map((modelId) => {
    if (isAnthropicModel(modelId)) {
      return runAnthropicModel(modelId, prompt);
    }
    return runOpenAIModel(modelId, prompt);
  });

  const settled = await Promise.allSettled(tasks);
  const results = settled.map((result, i) => {
    if (result.status === 'fulfilled') {
      return result.value;
    }
    return {
      modelId: models[i],
      text: '',
      latency: 0,
      inputTokens: 0,
      outputTokens: 0,
      error: result.reason instanceof Error ? formatApiError(result.reason) : 'Unknown error',
    };
  });

  res.json({ results });
});

interface ScoreRequestBody {
  prompt: string;
  output: string;
}

router.post('/score', async (req: Request, res: Response) => {
  const { prompt, output } = req.body as ScoreRequestBody;

  if (!prompt || !output) {
    res.status(400).json({ error: 'prompt and output are required' });
    return;
  }

  try {
    const client = getAnthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 256,
      system:
        'You are an output evaluator. Respond ONLY with JSON: {"score": 8, "reason": "one sentence"}',
      messages: [
        {
          role: 'user',
          content: `Prompt:\n${prompt}\n\nOutput to evaluate:\n${output}`,
        },
      ],
    });

    const rawText =
      response.content[0]?.type === 'text' ? response.content[0].text : '';

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      res.status(500).json({ error: 'Failed to parse score response' });
      return;
    }

    const parsed = JSON.parse(jsonMatch[0]) as { score: number; reason: string };
    const score = Math.min(10, Math.max(1, Math.round(parsed.score)));

    res.json({ score, reason: parsed.reason ?? '' });
  } catch (err) {
    res.status(500).json({
      error: formatApiError(err),
    });
  }
});

export default router;
