export const QUIZ_DURATION_SECONDS = 30 * 60; // 30 minutes
export const TIMER_WARNING_SECONDS = 10 * 60; // Last 10 minutes in red

export function formatTimer(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatTimeTaken(
  startedAt?: string | null,
  completedAt?: string | null
): string {
  if (!startedAt || !completedAt) return "—";
  const startMs = new Date(startedAt).getTime();
  const endMs = new Date(completedAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return "—";
  const totalSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}
