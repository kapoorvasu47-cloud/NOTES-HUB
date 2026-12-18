import type { StickerItem } from '../types/notes';

export type StickerCategory =
  | 'Notes & Tape'
  | 'Study Badges'
  | 'Planner Flags'
  | 'Mood & Weather';

export interface StickerCatalogEntry {
  id: string;
  label: string;
  category: StickerCategory;
  defaultWidth: number;
  defaultHeight: number;
}

export const STICKER_CATEGORIES: StickerCategory[] = [
  'Notes & Tape',
  'Study Badges',
  'Planner Flags',
  'Mood & Weather',
];

export const STICKER_CATALOG: StickerCatalogEntry[] = [
  {
    id: 'sticky-cream',
    label: 'Folded Note',
    category: 'Notes & Tape',
    defaultWidth: 112,
    defaultHeight: 112,
  },
  {
    id: 'washi-peach',
    label: 'Peach Washi Tape',
    category: 'Notes & Tape',
    defaultWidth: 156,
    defaultHeight: 42,
  },
  {
    id: 'washi-mint',
    label: 'Mint Washi Tape',
    category: 'Notes & Tape',
    defaultWidth: 156,
    defaultHeight: 42,
  },
  {
    id: 'sticker-paperclip',
    label: 'Paperclip',
    category: 'Notes & Tape',
    defaultWidth: 74,
    defaultHeight: 96,
  },
  {
    id: 'sticker-badge-100',
    label: '100% Score',
    category: 'Study Badges',
    defaultWidth: 104,
    defaultHeight: 104,
  },
  {
    id: 'sticker-book',
    label: 'Study Book',
    category: 'Study Badges',
    defaultWidth: 108,
    defaultHeight: 96,
  },
  {
    id: 'sticker-bulb',
    label: 'Key Idea',
    category: 'Study Badges',
    defaultWidth: 94,
    defaultHeight: 106,
  },
  {
    id: 'sticker-trophy',
    label: 'Goal Met',
    category: 'Study Badges',
    defaultWidth: 98,
    defaultHeight: 104,
  },
  {
    id: 'sticker-flag-exam',
    label: 'Exam Focus',
    category: 'Planner Flags',
    defaultWidth: 136,
    defaultHeight: 54,
  },
  {
    id: 'sticker-flag-todo',
    label: 'Action Tag',
    category: 'Planner Flags',
    defaultWidth: 136,
    defaultHeight: 54,
  },
  {
    id: 'sticker-bookmark',
    label: 'Ribbon Tab',
    category: 'Planner Flags',
    defaultWidth: 76,
    defaultHeight: 112,
  },
  {
    id: 'sticker-check',
    label: 'Done Seal',
    category: 'Planner Flags',
    defaultWidth: 96,
    defaultHeight: 96,
  },
  {
    id: 'sticker-cloud',
    label: 'Soft Cloud',
    category: 'Mood & Weather',
    defaultWidth: 116,
    defaultHeight: 84,
  },
  {
    id: 'sticker-sun',
    label: 'Bright Sun',
    category: 'Mood & Weather',
    defaultWidth: 98,
    defaultHeight: 98,
  },
  {
    id: 'sticker-coffee',
    label: 'Study Break',
    category: 'Mood & Weather',
    defaultWidth: 96,
    defaultHeight: 104,
  },
  {
    id: 'sticker-star',
    label: 'Gold Star',
    category: 'Mood & Weather',
    defaultWidth: 96,
    defaultHeight: 96,
  },
];

export function getStickerEntry(stickerId: string): StickerCatalogEntry | undefined {
  return STICKER_CATALOG.find((item) => item.id === stickerId);
}

function drawRoundedPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
): void {
  let rot = -Math.PI / 2;
  const step = Math.PI / spikes;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(rot) * r;
    const py = cy + Math.sin(rot) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
    rot += step;
  }
  ctx.closePath();
}

export function drawStickerToCanvas(
  ctx: CanvasRenderingContext2D,
  st: Pick<StickerItem, 'x' | 'y' | 'width' | 'height' | 'stickerId' | 'label' | 'color'>
): void {
  const { x, y, width: w, height: h, stickerId } = st;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const s = Math.min(w, h);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (stickerId) {
    case 'sticky-cream': {
      const fold = Math.min(w, h) * 0.22;
      ctx.shadowColor = 'rgba(15,23,42,0.16)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 4);
      ctx.lineTo(x + w - 4, y + 4);
      ctx.lineTo(x + w - 4, y + h - fold - 4);
      ctx.lineTo(x + w - fold - 4, y + h - 4);
      ctx.lineTo(x + 4, y + h - 4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Corner fold
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(x + w - 4, y + h - fold - 4);
      ctx.lineTo(x + w - fold - 4, y + h - 4);
      ctx.lineTo(x + w - fold - 4, y + h - fold - 4);
      ctx.closePath();
      ctx.fill();

      // Ruled lines inside
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.24)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const ly = y + h * (0.3 + i * 0.17);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.18, ly);
        ctx.lineTo(x + w * 0.8, ly);
        ctx.stroke();
      }
      break;
    }

    case 'washi-peach':
    case 'washi-mint': {
      const isPeach = stickerId === 'washi-peach';
      const fill = isPeach ? 'rgba(253, 186, 116, 0.72)' : 'rgba(110, 231, 183, 0.68)';
      const stripe = isPeach ? 'rgba(234, 88, 12, 0.25)' : 'rgba(5, 150, 105, 0.24)';
      ctx.fillStyle = fill;
      ctx.beginPath();
      const teeth = 5;
      const dx = 7;
      ctx.moveTo(x + dx, y + 3);
      ctx.lineTo(x + w - dx, y + 3);
      for (let i = 0; i <= teeth; i++) {
        const ty = y + 3 + ((h - 6) * i) / teeth;
        const tx = i % 2 === 0 ? x + w - 2 : x + w - dx;
        ctx.lineTo(tx, ty);
      }
      ctx.lineTo(x + dx, y + h - 3);
      for (let i = teeth; i >= 0; i--) {
        const ty = y + 3 + ((h - 6) * i) / teeth;
        const tx = i % 2 === 0 ? x + 2 : x + dx;
        ctx.lineTo(tx, ty);
      }
      ctx.closePath();
      ctx.fill();

      // Diagonal subtle pattern
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = stripe;
      ctx.lineWidth = 3;
      for (let sx = x - h; sx < x + w + h; sx += 14) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + h, y);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }

    case 'sticker-paperclip': {
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = Math.max(3.2, s * 0.075);
      ctx.beginPath();
      const pw = w * 0.44;
      const ph = h * 0.82;
      const px = cx - pw / 2;
      const py = cy - ph / 2;
      ctx.moveTo(px + pw * 0.22, py + ph * 0.72);
      ctx.lineTo(px + pw * 0.22, py + ph * 0.22);
      ctx.arc(cx, py + ph * 0.22, pw * 0.42, Math.PI, 0, false);
      ctx.lineTo(cx + pw * 0.42, py + ph * 0.78);
      ctx.arc(cx, py + ph * 0.78, pw * 0.34, 0, Math.PI, false);
      ctx.lineTo(cx - pw * 0.34, py + ph * 0.36);
      ctx.arc(cx, py + ph * 0.36, pw * 0.2, Math.PI, 0, false);
      ctx.lineTo(cx + pw * 0.2, py + ph * 0.65);
      ctx.stroke();
      break;
    }

    case 'sticker-badge-100': {
      drawStarPath(ctx, cx, cy, 12, s * 0.45, s * 0.37);
      ctx.fillStyle = '#EF4444';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.31, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF1F2';
      ctx.fill();

      ctx.fillStyle = '#DC2626';
      ctx.font = `800 ${Math.round(s * 0.27)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('100%', cx, cy + 1);
      break;
    }

    case 'sticker-book': {
      const bw = w * 0.78;
      const bh = h * 0.72;
      const bx = cx - bw / 2;
      const by = cy - bh / 2;
      // Cover
      drawRoundedPath(ctx, bx, by, bw, bh, 8);
      ctx.fillStyle = '#1D396C';
      ctx.fill();
      // Pages
      drawRoundedPath(ctx, bx + bw * 0.14, by + 5, bw * 0.8, bh - 10, 5);
      ctx.fillStyle = '#FAF6E8';
      ctx.fill();
      // Center crease
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + bw * 0.04, by + 7);
      ctx.lineTo(cx + bw * 0.04, by + bh - 7);
      ctx.stroke();
      // Lines on pages
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const ly = by + bh * (0.26 + i * 0.15);
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.22, ly);
        ctx.lineTo(cx - bw * 0.03, ly);
        ctx.moveTo(cx + bw * 0.11, ly);
        ctx.lineTo(bx + bw * 0.86, ly);
        ctx.stroke();
      }
      // Ribbon bookmark
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(cx + bw * 0.18, by + 3, bw * 0.09, bh * 0.34);
      break;
    }

    case 'sticker-bulb': {
      // Glow halo
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.08, s * 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Bulb glass
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#CA8A04';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.1, s * 0.28, Math.PI * 0.78, Math.PI * 0.22, false);
      ctx.lineTo(cx + s * 0.13, cy + h * 0.22);
      ctx.lineTo(cx - s * 0.13, cy + h * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Screw cap
      drawRoundedPath(ctx, cx - s * 0.13, cy + h * 0.23, s * 0.26, h * 0.13, 4);
      ctx.fillStyle = '#64748B';
      ctx.fill();

      // Spark rays
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      for (let a = -Math.PI * 0.85; a <= -Math.PI * 0.15; a += Math.PI * 0.23) {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * s * 0.34, cy - h * 0.1 + Math.sin(a) * s * 0.34);
        ctx.lineTo(cx + Math.cos(a) * s * 0.44, cy - h * 0.1 + Math.sin(a) * s * 0.44);
        ctx.stroke();
      }
      break;
    }

    case 'sticker-trophy': {
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 2;
      // Handles
      ctx.beginPath();
      ctx.arc(cx - s * 0.23, cy - h * 0.12, s * 0.12, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + s * 0.23, cy - h * 0.12, s * 0.12, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();

      // Cup
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.24, cy - h * 0.32);
      ctx.lineTo(cx + s * 0.24, cy - h * 0.32);
      ctx.quadraticCurveTo(cx + s * 0.22, cy + h * 0.1, cx, cy + h * 0.12);
      ctx.quadraticCurveTo(cx - s * 0.22, cy + h * 0.1, cx - s * 0.24, cy - h * 0.32);
      ctx.fill();
      ctx.stroke();

      // Stem & base
      ctx.fillRect(cx - s * 0.05, cy + h * 0.12, s * 0.1, h * 0.16);
      drawRoundedPath(ctx, cx - s * 0.22, cy + h * 0.27, s * 0.44, h * 0.11, 4);
      ctx.fillStyle = '#B45309';
      ctx.fill();
      break;
    }

    case 'sticker-flag-exam':
    case 'sticker-flag-todo': {
      const isExam = stickerId === 'sticker-flag-exam';
      const bg = isExam ? '#EF4444' : '#0EA5E9';
      const text = st.label || (isExam ? 'EXAM KEY' : 'TO DO');
      ctx.shadowColor = 'rgba(15,23,42,0.16)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 6);
      ctx.lineTo(x + w - 16, y + 6);
      ctx.lineTo(x + w - 4, cy);
      ctx.lineTo(x + w - 16, y + h - 6);
      ctx.lineTo(x + 6, y + h - 6);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${Math.round(h * 0.34)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cx - 4, cy + 1, w - 26);
      break;
    }

    case 'sticker-bookmark': {
      ctx.shadowColor = 'rgba(15,23,42,0.18)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#7C3AED';
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.3, y + 6);
      ctx.lineTo(cx + w * 0.3, y + 6);
      ctx.lineTo(cx + w * 0.3, y + h - 6);
      ctx.lineTo(cx, y + h - h * 0.22);
      ctx.lineTo(cx - w * 0.3, y + h - 6);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = 'transparent';
      drawStarPath(ctx, cx, y + h * 0.36, 5, w * 0.16, w * 0.075);
      ctx.fillStyle = '#FDE047';
      ctx.fill();
      break;
    }

    case 'sticker-check': {
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#10B981';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(4, s * 0.09);
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.18, cy + s * 0.02);
      ctx.lineTo(cx - s * 0.04, cy + s * 0.16);
      ctx.lineTo(cx + s * 0.2, cy - s * 0.14);
      ctx.stroke();
      break;
    }

    case 'sticker-cloud': {
      ctx.shadowColor = 'rgba(15,23,42,0.14)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.fillStyle = '#E0F2FE';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx - w * 0.18, cy + h * 0.08, s * 0.24, Math.PI * 0.5, Math.PI * 1.45);
      ctx.arc(cx - w * 0.02, cy - h * 0.1, s * 0.28, Math.PI * 1.05, Math.PI * 1.95);
      ctx.arc(cx + w * 0.19, cy + h * 0.05, s * 0.22, Math.PI * 1.45, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();
      break;
    }

    case 'sticker-sun': {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * s * 0.29, cy + Math.sin(a) * s * 0.29);
        ctx.lineTo(cx + Math.cos(a) * s * 0.43, cy + Math.sin(a) * s * 0.43);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.23, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.strokeStyle = '#EA580C';
      ctx.lineWidth = 2;
      ctx.stroke();
      break;
    }

    case 'sticker-coffee': {
      drawRoundedPath(ctx, cx - w * 0.26, cy - h * 0.1, w * 0.48, h * 0.52, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.4;
      ctx.fill();
      ctx.stroke();
      // Handle
      ctx.beginPath();
      ctx.arc(cx + w * 0.24, cy + h * 0.14, s * 0.13, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Coffee band
      ctx.fillStyle = '#D97706';
      ctx.fillRect(cx - w * 0.24, cy + h * 0.04, w * 0.44, h * 0.18);
      // Steam
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      for (const ox of [-w * 0.08, w * 0.06]) {
        ctx.beginPath();
        ctx.moveTo(cx + ox, cy - h * 0.18);
        ctx.quadraticCurveTo(cx + ox - 5, cy - h * 0.28, cx + ox + 2, cy - h * 0.36);
        ctx.stroke();
      }
      break;
    }

    case 'sticker-star':
    default: {
      drawStarPath(ctx, cx, cy, 5, s * 0.42, s * 0.19);
      ctx.fillStyle = st.color || '#FACC15';
      ctx.fill();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}
