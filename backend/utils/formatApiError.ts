/** Extract a human-readable message from Anthropic/OpenAI SDK errors */
export function formatApiError(err: unknown): string {
  if (!(err instanceof Error)) {
    return 'Unknown error';
  }

  const apiErr = err as {
    message: string;
    error?: { message?: string; type?: string };
    status?: number;
  };

  if (apiErr.error?.message) {
    return apiErr.error.message;
  }

  const jsonStart = apiErr.message.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(apiErr.message.slice(jsonStart)) as {
        error?: { message?: string };
        message?: string;
      };
      if (parsed.error?.message) return parsed.error.message;
      if (parsed.message) return parsed.message;
    } catch {
      // use raw message below
    }
  }

  return apiErr.message;
}

export function isBillingError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('credit balance') ||
    lower.includes('billing') ||
    lower.includes('insufficient') ||
    lower.includes('quota')
  );
}
