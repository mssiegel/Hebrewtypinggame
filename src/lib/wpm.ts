export const CHARS_PER_TYPING_WORD = 5;
export const WPM_WARMUP_MS = 3000;
export const WPM_SMOOTHING = 0.25;

export function calculateCharacterWpm(correctChars: number, elapsedMs: number) {
  if (correctChars <= 0 || elapsedMs <= 0) return 0;

  return (correctChars / CHARS_PER_TYPING_WORD / elapsedMs) * 60000;
}

export function smoothWpm(previousWpm: number, nextWpm: number) {
  if (previousWpm <= 0) return nextWpm;

  return previousWpm * (1 - WPM_SMOOTHING) + nextWpm * WPM_SMOOTHING;
}
