import type { CoverStyle, PageOrientation, PaperStyle, PaperTone } from '../types/notes';

export const PAPER_TEMPLATE_LIST: Array<{
  id: PaperStyle;
  label: string;
  category: 'Essentials' | 'Writing papers' | 'Planner & Creative';
}> = [
  { id: 'blank', label: 'Blank', category: 'Essentials' },
  { id: 'dot', label: 'Dotted Paper', category: 'Essentials' },
  { id: 'ruled-narrow', label: 'Ruled Narrow', category: 'Essentials' },
  { id: 'ruled', label: 'Ruled Wide', category: 'Essentials' },
  { id: 'cream-grid', label: 'Squared Paper', category: 'Essentials' },
  { id: 'white-grid', label: 'Fine Grid', category: 'Essentials' },
  { id: 'cornell', label: 'Cornell', category: 'Writing papers' },
  { id: 'legal', label: 'Legal', category: 'Writing papers' },
  { id: 'single-column', label: 'Single Column', category: 'Writing papers' },
  { id: 'weekly-planner', label: 'Weekly Planner', category: 'Planner & Creative' },
  { id: 'daily-journal', label: 'Daily Journal', category: 'Planner & Creative' },
  { id: 'checklist', label: 'Action Checklist', category: 'Planner & Creative' },
  { id: 'isometric', label: 'Isometric 3D', category: 'Planner & Creative' },
  { id: 'music-staff', label: 'Music Staff', category: 'Planner & Creative' },
];

export const PAPER_STYLE_LABEL_MAP: Record<PaperStyle, string> = Object.fromEntries(
  PAPER_TEMPLATE_LIST.map((t) => [t.id, t.label])
) as Record<PaperStyle, string>;

export const PAPER_TONE_OPTIONS: Array<{
  id: PaperTone;
  label: string;
  bg: string;
  line: string;
  majorLine: string;
  text: string;
}> = [
  {
    id: 'yellow',
    label: 'Yellow Paper',
    bg: '#FAF6E8',
    line: 'rgba(170, 162, 130, 0.34)',
    majorLine: 'rgba(148, 140, 110, 0.54)',
    text: '#1E293B',
  },
  {
    id: 'white',
    label: 'White Paper',
    bg: '#FFFFFF',
    line: '#DCE3EC',
    majorLine: '#CBD5E1',
    text: '#0F172A',
  },
  {
    id: 'dark',
    label: 'Dark Paper',
    bg: '#1F2127',
    line: 'rgba(255, 255, 255, 0.11)',
    majorLine: 'rgba(255, 255, 255, 0.22)',
    text: '#F1F5F9',
  },
];

export function resolvePaperTone(style: PaperStyle, explicitTone?: PaperTone): PaperTone {
  if (explicitTone) return explicitTone;
  if (
    style === 'cream-grid' ||
    style === 'daily-journal' ||
    style === 'weekly-planner' ||
    style === 'legal'
  ) {
    return 'yellow';
  }
  return 'white';
}

export function getPaperDimensions(orientation: PageOrientation): { width: number; height: number } {
  return orientation === 'landscape'
    ? { width: 1056, height: 816 }
    : { width: 816, height: 1056 };
}

export const COVER_LAYOUT_LIST: Array<{
  id: CoverStyle;
  label: string;
}> = [
  { id: 'classic-spine', label: 'Classic Bound' },
  { id: 'linen-band', label: 'Linen Ribbon' },
  { id: 'leather-framed', label: 'Leather Frame' },
  { id: 'academic-grid', label: 'Academic Grid' },
  { id: 'minimal-editorial', label: 'Editorial Split' },
  { id: 'botanical-duo', label: 'Botanical Arch' },
  { id: 'midnight-foil', label: 'Foil Border' },
  { id: 'kraft-field', label: 'Field Journal' },
];

export const EXPANDED_COVER_COLORS = [
  '#B6A993', // Warm Sand (Goodnotes style)
  '#1D396C', // Classic Navy
  '#2F5E4E', // Forest Green
  '#7C2D12', // Terracotta Leather
  '#4C1D95', // Deep Plum
  '#334155', // Slate Charcoal
  '#B45309', // Warm Ochre
  '#0F766E', // Sea Teal
  '#9D174D', // Berry Rose
  '#4338CA', // Indigo Ink
];
