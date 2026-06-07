/** Split text into sentences for diff highlighting */
function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

export interface DiffSegment {
  text: string;
  unique: boolean;
}

/**
 * Highlight sentences present in `text` but not in `otherText`.
 * Uses simple sentence-level comparison (case-insensitive).
 */
export function diffHighlight(text: string, otherText: string): DiffSegment[] {
  if (!otherText.trim()) {
    return [{ text, unique: false }];
  }

  const otherSentences = new Set(
    splitSentences(otherText).map(normalize)
  );

  const sentences = splitSentences(text);
  if (sentences.length === 0) {
    return [{ text, unique: false }];
  }

  return sentences.map((sentence) => ({
    text: sentence,
    unique: !otherSentences.has(normalize(sentence)),
  }));
}
