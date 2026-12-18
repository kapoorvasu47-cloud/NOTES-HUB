export interface StickyNoteSwatch {
  id: string;
  label: string;
  bg: string;
  text: string;
  border: string;
}

export const STICKY_NOTE_COLORS: StickyNoteSwatch[] = [
  { id: 'butter', label: 'Butter Yellow', bg: '#FEF08A', text: '#1E293B', border: '#EAB308' },
  { id: 'cream', label: 'Warm Cream', bg: '#FEF3C7', text: '#1E293B', border: '#F59E0B' },
  { id: 'mint', label: 'Soft Mint', bg: '#BBF7D0', text: '#14532D', border: '#22C55E' },
  { id: 'sky', label: 'Sky Blue', bg: '#BAE6FD', text: '#0C4A6E', border: '#0EA5E9' },
  { id: 'lavender', label: 'Lavender', bg: '#DDD6FE', text: '#3B0764', border: '#8B5CF6' },
  { id: 'blush', label: 'Blush Pink', bg: '#FBCFE8', text: '#500724', border: '#EC4899' },
  { id: 'peach', label: 'Warm Peach', bg: '#FED7AA', text: '#431407', border: '#F97316' },
  { id: 'sage', label: 'Sage Lime', bg: '#D9F99D', text: '#1A2E05', border: '#84CC16' },
  { id: 'cloud', label: 'Cloud Gray', bg: '#E2E8F0', text: '#0F172A', border: '#94A3B8' },
];

export const DEFAULT_STICKY_COLOR = STICKY_NOTE_COLORS[0].bg;

export const DEFAULT_STICKY_SIZE = {
  width: 220,
  height: 180,
};

function isHexDark(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
}

export function getStickyNotePalette(color?: string): {
  bg: string;
  text: string;
  border: string;
} {
  if (!color) {
    return {
      bg: STICKY_NOTE_COLORS[0].bg,
      text: STICKY_NOTE_COLORS[0].text,
      border: STICKY_NOTE_COLORS[0].border,
    };
  }
  const normalized = color.toLowerCase();
  const match = STICKY_NOTE_COLORS.find((swatch) => swatch.bg.toLowerCase() === normalized);
  if (match) {
    return { bg: match.bg, text: match.text, border: match.border };
  }
  return {
    bg: color,
    text: isHexDark(color) ? '#F8FAFC' : '#1E293B',
    border: 'rgba(15, 23, 42, 0.16)',
  };
}
