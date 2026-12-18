import type { AudioMarker, NotebookAudioClip } from '../types/notes';

export const PLAYBACK_SPEEDS = [1, 1.25, 1.5, 2] as const;

export function nextPlaybackRate(current: number): number {
  const idx = PLAYBACK_SPEEDS.findIndex((s) => Math.abs(s - current) < 0.01);
  return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
}

export function formatDurationMs(ms: number): string {
  const safeSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(safeSec / 60);
  const secs = safeSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function addAudioMarker(
  markers: AudioMarker[],
  marker: AudioMarker
): AudioMarker[] {
  return [...markers, marker].sort((a, b) => a.timestampMs - b.timestampMs);
}

export interface StoredAudioClipRecord {
  clip: NotebookAudioClip;
  blob: Blob;
}
