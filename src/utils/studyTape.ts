import type { StudyTapeItem } from '../types/notes';

export const STUDY_TAPE_COLORS = [
  { id: 'slate', label: 'Obsidian Tape', hex: '#1E293B', stripe: '#334155' },
  { id: 'indigo', label: 'Cobalt Study', hex: '#1D4ED8', stripe: '#3B82F6' },
  { id: 'amber', label: 'Amber Mask', hex: '#B45309', stripe: '#D97706' },
  { id: 'emerald', label: 'Sage Recall', hex: '#047857', stripe: '#10B981' },
];

export const DEFAULT_STUDY_TAPE_COLOR = STUDY_TAPE_COLORS[0].hex;

export function getStudyTapePalette(color: string): { hex: string; stripe: string } {
  const found = STUDY_TAPE_COLORS.find((c) => c.hex.toLowerCase() === color.toLowerCase());
  return found ? { hex: found.hex, stripe: found.stripe } : { hex: color, stripe: 'rgba(255,255,255,0.22)' };
}

export function normalizeStudyTapeRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  pageWidth: number,
  pageHeight: number
): { x: number; y: number; width: number; height: number } | null {
  const minX = Math.max(0, Math.min(x1, x2));
  const minY = Math.max(0, Math.min(y1, y2));
  const maxX = Math.min(pageWidth, Math.max(x1, x2));
  const maxY = Math.min(pageHeight, Math.max(y1, y2));
  const width = maxX - minX;
  const height = maxY - minY;
  if (width < 16 && height < 12) return null;
  return {
    x: Math.round(minX),
    y: Math.round(minY),
    width: Math.max(24, Math.round(width)),
    height: Math.max(18, Math.round(height)),
  };
}

export function hitTestStudyTape(
  tape: StudyTapeItem,
  x: number,
  y: number,
  padding = 6
): boolean {
  return (
    x >= tape.x - padding &&
    x <= tape.x + tape.width + padding &&
    y >= tape.y - padding &&
    y <= tape.y + tape.height + padding
  );
}

export function toggleStudyTapeReveal(
  tapes: StudyTapeItem[],
  tapeId: string
): StudyTapeItem[] {
  return tapes.map((t) => (t.id === tapeId ? { ...t, revealed: !t.revealed } : t));
}

export function setAllStudyTapesRevealed(
  tapes: StudyTapeItem[],
  revealed: boolean
): StudyTapeItem[] {
  return tapes.map((t) => ({ ...t, revealed }));
}
