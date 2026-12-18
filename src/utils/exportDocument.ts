import { jsPDF } from 'jspdf';
import type {
  CoverStyle,
  InkStroke,
  NotebookDocument,
  PageData,
  PaperStyle,
  PaperTone,
  ShapeItem,
  StickyNoteItem,
  StudyTapeItem,
} from '../types/notes';
import { getFontCssFamily } from './handwritingFonts';
import { renderPdfPageToCanvas } from './pdfEngine';
import { getHeartOutlinePoints, getNormalizedBox, getPolygonVertices } from './shapeGeometry';
import { drawStickerToCanvas } from './stickers';
import { getStickyNotePalette } from './stickyNotes';
import { getStudyTapePalette } from './studyTape';
import { PAPER_TONE_OPTIONS, resolvePaperTone } from './templates';

export function drawCoverPageBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  title: string,
  coverColor = '#B6A993',
  coverStyle: CoverStyle = 'classic-spine'
): void {
  ctx.save();
  ctx.fillStyle = coverColor;
  ctx.fillRect(0, 0, width, height);

  // Subtle spine shadow on left edge
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.fillRect(0, 0, 34, height);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(34, 0, 2, height);

  if (coverStyle === 'linen-band') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(width - 74, 0, 30, height);
  } else if (coverStyle === 'leather-framed') {
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(54, 28, width - 82, height - 56);
    ctx.setLineDash([]);
  } else if (coverStyle === 'academic-grid') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 58; x < width; x += 36) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 36; y < height; y += 36) {
      ctx.moveTo(34, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  } else if (coverStyle === 'minimal-editorial') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(34, height * 0.52, width - 34, height * 0.48);
  } else if (coverStyle === 'botanical-duo') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.arc(width - 40, 80, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    ctx.beginPath();
    ctx.arc(width - 140, height - 40, 110, 0, Math.PI * 2);
    ctx.fill();
  } else if (coverStyle === 'midnight-foil') {
    ctx.strokeStyle = 'rgba(252, 211, 77, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(54, 28, width - 82, height - 56);
  } else if (coverStyle === 'kraft-field') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(64, 52, width - 104, 2);
    ctx.fillRect(64, 68, 96, 6);
  }

  // Tactile cover label plate matching Goodnotes/NoteInk aesthetic
  const plateW = Math.min(540, width - 140);
  const plateH = 148;
  const plateX = 34 + (width - 34 - plateW) / 2;
  const plateY = Math.round(height * 0.26);

  ctx.fillStyle = 'rgba(250, 246, 232, 0.94)';
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(plateX, plateY, plateW, plateH, 12);
  } else {
    ctx.rect(plateX, plateY, plateW, plateH);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(title || 'Untitled Notebook', plateX + plateW / 2, plateY + plateH * 0.44, plateW - 48);

  ctx.fillStyle = '#64748B';
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NOTEBOOK COVER', plateX + plateW / 2, plateY + plateH * 0.74);

  // Subtle decorative ruled icon at bottom right (matching Goodnotes cover badge)
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 2;
  const bx = width - 92;
  const by = height - 84;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(bx, by + i * 10);
    ctx.lineTo(bx + 36, by + i * 10);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: PaperStyle,
  paperTone?: PaperTone
): void {
  const toneId = resolvePaperTone(style, paperTone);
  const tone = PAPER_TONE_OPTIONS.find((t) => t.id === toneId) ?? PAPER_TONE_OPTIONS[1];
  const isDark = toneId === 'dark';

  ctx.fillStyle = tone.bg;
  ctx.fillRect(0, 0, width, height);

  if (style === 'cream-grid' || style === 'white-grid') {
    const minor = 24;
    const major = 96;
    ctx.lineWidth = 1;
    ctx.strokeStyle = tone.line;
    ctx.beginPath();
    for (let x = minor; x < width; x += minor) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = minor; y < height; y += minor) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();

    if (style === 'cream-grid') {
      ctx.strokeStyle = tone.majorLine;
      ctx.beginPath();
      for (let x = major; x < width; x += major) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let y = major; y < height; y += major) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();
    }
    return;
  }

  if (style === 'dot') {
    const step = 28;
    ctx.fillStyle = isDark ? 'rgba(203, 213, 225, 0.35)' : '#94A3B8';
    ctx.beginPath();
    for (let x = step; x < width; x += step) {
      for (let y = step; y < height; y += step) {
        ctx.rect(x - 1.25, y - 1.25, 2.5, 2.5);
      }
    }
    ctx.fill();
  } else if (style === 'ruled' || style === 'ruled-narrow' || style === 'legal') {
    const topMargin = style === 'legal' ? 86 : 72;
    const lineGap = style === 'ruled-narrow' ? 24 : 32;
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.22)' : '#C7D6EA';
    ctx.beginPath();
    for (let y = topMargin; y < height - 40; y += lineGap) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
    if (style === 'ruled' || style === 'legal') {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.beginPath();
      ctx.moveTo(76.5, 0);
      ctx.lineTo(76.5, height);
      ctx.stroke();
    }
  } else if (style === 'single-column') {
    const topMargin = 72;
    const lineGap = 30;
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.2)' : '#CBD5E1';
    ctx.beginPath();
    for (let y = topMargin; y < height - 40; y += lineGap) {
      ctx.moveTo(48, y + 0.5);
      ctx.lineTo(width - 48, y + 0.5);
    }
    ctx.stroke();
  } else if (style === 'cornell') {
    const headerY = 88;
    const cueX = Math.round(width * 0.28);
    const summaryY = height - 168;

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tone.majorLine;
    ctx.beginPath();
    ctx.moveTo(32, headerY);
    ctx.lineTo(width - 32, headerY);
    ctx.moveTo(cueX, headerY);
    ctx.lineTo(cueX, summaryY);
    ctx.moveTo(32, summaryY);
    ctx.lineTo(width - 32, summaryY);
    ctx.stroke();

    ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TOPIC / DATE', 36, 42);
    ctx.fillText('CUES / QUESTIONS', 36, headerY + 22);
    ctx.fillText('NOTES', cueX + 14, headerY + 22);
    ctx.fillText('SUMMARY', 36, summaryY + 22);

    ctx.lineWidth = 1;
    ctx.strokeStyle = tone.line;
    ctx.beginPath();
    for (let y = headerY + 34; y < summaryY - 12; y += 28) {
      ctx.moveTo(cueX + 10, y + 0.5);
      ctx.lineTo(width - 32, y + 0.5);
    }
    for (let y = summaryY + 36; y < height - 28; y += 28) {
      ctx.moveTo(32, y + 0.5);
      ctx.lineTo(width - 32, y + 0.5);
    }
    ctx.stroke();
  } else if (style === 'weekly-planner') {
    const days = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY', 'WEEKLY GOALS'];
    const padX = 36;
    const topY = 84;
    const cols = 2;
    const rows = 4;
    const gap = 16;
    const cardW = (width - padX * 2 - gap) / cols;
    const cardH = (height - topY - 40 - gap * (rows - 1)) / rows;

    ctx.fillStyle = isDark ? '#CBD5E1' : '#475569';
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('WEEKLY PLANNER', padX, 46);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.18)' : '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width - 220, 48);
    ctx.lineTo(width - padX, 48);
    ctx.stroke();

    days.forEach((day, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (cardW + gap);
      const y = topY + row * (cardH + gap);

      ctx.fillStyle = isDark ? '#262932' : '#FFFFFF';
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.16)' : '#CBD5E1';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = isDark
        ? idx >= 5
          ? '#93C5FD'
          : '#E2E8F0'
        : idx >= 5
          ? '#1D396C'
          : '#334155';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(day, x + 12, y + 22);

      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.1)' : '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let ly = y + 36; ly < y + cardH - 12; ly += 26) {
        ctx.moveTo(x + 12, ly + 0.5);
        ctx.lineTo(x + cardW - 12, ly + 0.5);
      }
      ctx.stroke();
    });
  } else if (style === 'daily-journal') {
    const padX = 48;
    ctx.fillStyle = isDark ? '#F1F5F9' : '#1E293B';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DAILY JOURNAL', padX, 54);
    ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
    ctx.font = '500 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DATE:', width - 220, 54);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.2)' : '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(width - 178, 56);
    ctx.lineTo(width - padX, 56);
    ctx.stroke();

    // Top Focus / Gratitude card
    ctx.fillStyle = isDark ? '#262932' : '#FFFFFF';
    ctx.fillRect(padX, 78, width - padX * 2, 132);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.16)' : '#D6D3C9';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(padX, 78, width - padX * 2, 132);
    ctx.fillStyle = isDark ? '#94A3B8' : '#64748B';
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TODAY’S TOP PRIORITIES & GRATITUDE', padX + 14, 98);

    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.1)' : '#E7E4DA';
    ctx.beginPath();
    for (let y = 122; y <= 194; y += 26) {
      ctx.moveTo(padX + 14, y + 0.5);
      ctx.lineTo(width - padX - 14, y + 0.5);
    }
    // Main journal lines
    for (let y = 246; y < height - 44; y += 30) {
      ctx.moveTo(padX, y + 0.5);
      ctx.lineTo(width - padX, y + 0.5);
    }
    ctx.stroke();
  } else if (style === 'checklist') {
    const padX = 48;
    const gap = 34;
    ctx.fillStyle = isDark ? '#E2E8F0' : '#334155';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ACTION CHECKLIST', padX, 52);

    ctx.lineWidth = 1.1;
    for (let y = 88; y < height - 44; y += gap) {
      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.55)' : '#94A3B8';
      ctx.strokeRect(padX, y - 13, 14, 14);
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.12)' : '#DCE4EF';
      ctx.beginPath();
      ctx.moveTo(padX + 26, y + 0.5);
      ctx.lineTo(width - padX, y + 0.5);
      ctx.stroke();
    }
  } else if (style === 'isometric') {
    const step = 32;
    const dx = step * Math.cos(Math.PI / 6);
    const dy = step * Math.sin(Math.PI / 6);
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = isDark ? 'rgba(203, 213, 225, 0.18)' : 'rgba(148, 163, 184, 0.42)';
    ctx.beginPath();
    // Vertical lines
    for (let x = dx; x < width; x += dx) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    // 30 deg & -30 deg diagonals
    for (let y = -width; y < height + width; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y + (width / dx) * dy);
      ctx.moveTo(0, y);
      ctx.lineTo(width, y - (width / dx) * dy);
    }
    ctx.stroke();
  } else if (style === 'music-staff') {
    const padX = 44;
    const staffGap = 104;
    const lineGap = 10;
    ctx.lineWidth = 1;
    ctx.strokeStyle = isDark ? 'rgba(203, 213, 225, 0.34)' : '#94A3B8';
    ctx.beginPath();
    for (let top = 84; top < height - 80; top += staffGap) {
      for (let i = 0; i < 5; i++) {
        const y = top + i * lineGap;
        ctx.moveTo(padX, y + 0.5);
        ctx.lineTo(width - padX, y + 0.5);
      }
    }
    ctx.stroke();
  }
}

export function drawStroke(ctx: CanvasRenderingContext2D, stroke: InkStroke): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;

  if (stroke.tool === 'highlighter') {
    ctx.globalAlpha = 0.34;
    ctx.globalCompositeOperation = 'multiply';
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const midX = (pts[i - 1].x + pts[i].x) / 2;
      const midY = (pts[i - 1].y + pts[i].y) / 2;
      ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, midX, midY);
    }
    if (pts.length === 1) {
      ctx.lineTo(pts[0].x + 0.1, pts[0].y + 0.1);
    } else {
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.globalAlpha = stroke.opacity;

  if (pts.length === 1) {
    const r = Math.max(0.08, (stroke.width * (0.6 + pts[0].pressure * 0.7)) / 2);
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Single continuous C1 midpoint spline for crisp ballpoint pen
  if (stroke.tool === 'pen') {
    ctx.lineWidth = stroke.width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    let prevMidX = pts[0].x;
    let prevMidY = pts[0].y;
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const currMidX = i < pts.length - 1 ? (p0.x + p1.x) / 2 : p1.x;
      const currMidY = i < pts.length - 1 ? (p0.y + p1.y) / 2 : p1.y;
      ctx.quadraticCurveTo(p0.x, p0.y, currMidX, currMidY);
      prevMidX = currMidX;
      prevMidY = currMidY;
    }
    void prevMidX;
    void prevMidY;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Variable-width continuous C1 midpoint spline for fountain nib
  let prevMidX = pts[0].x;
  let prevMidY = pts[0].y;

  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const currMidX = i < pts.length - 1 ? (p0.x + p1.x) / 2 : p1.x;
    const currMidY = i < pts.length - 1 ? (p0.y + p1.y) / 2 : p1.y;

    const pressure = (p0.pressure + p1.pressure) / 2;
    const weight = 0.68 + pressure * 0.48;
    ctx.lineWidth = Math.max(0.14, stroke.width * weight);

    ctx.beginPath();
    ctx.moveTo(prevMidX, prevMidY);
    ctx.quadraticCurveTo(p0.x, p0.y, currMidX, currMidY);
    ctx.stroke();

    prevMidX = currMidX;
    prevMidY = currMidY;
  }
  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  width: number
): void {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const headLen = Math.max(10, width * 3.5);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headLen * Math.cos(angle - Math.PI / 6),
    toY - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(toX, toY);
  ctx.lineTo(
    toX - headLen * Math.cos(angle + Math.PI / 6),
    toY - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: ShapeItem): void {
  ctx.save();
  ctx.strokeStyle = shape.color;
  ctx.fillStyle = shape.color;
  ctx.lineWidth = shape.width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const { x, y, w, h } = getNormalizedBox(shape);
  const paintFill = () => {
    if (!shape.filled) return;
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fill();
    ctx.restore();
  };

  if (shape.kind === 'rectangle') {
    if (shape.filled) {
      ctx.save();
      ctx.globalAlpha = 0.18;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
    }
    ctx.strokeRect(x, y, w, h);
  } else if (shape.kind === 'rounded-rect') {
    const r = Math.min(18, w * 0.22, h * 0.22);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.rect(x, y, w, h);
    }
    paintFill();
    ctx.stroke();
  } else if (shape.kind === 'ellipse') {
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
    paintFill();
    ctx.stroke();
  } else if (shape.kind === 'line') {
    ctx.beginPath();
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x2, shape.y2);
    ctx.stroke();
  } else if (shape.kind === 'dashed-line') {
    ctx.setLineDash([Math.max(6, shape.width * 2.4), Math.max(5, shape.width * 2)]);
    ctx.beginPath();
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x2, shape.y2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (shape.kind === 'arrow') {
    ctx.beginPath();
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x2, shape.y2);
    ctx.stroke();
    drawArrowHead(ctx, shape.x1, shape.y1, shape.x2, shape.y2, shape.width);
  } else if (shape.kind === 'double-arrow') {
    ctx.beginPath();
    ctx.moveTo(shape.x1, shape.y1);
    ctx.lineTo(shape.x2, shape.y2);
    ctx.stroke();
    drawArrowHead(ctx, shape.x1, shape.y1, shape.x2, shape.y2, shape.width);
    drawArrowHead(ctx, shape.x2, shape.y2, shape.x1, shape.y1, shape.width);
  } else if (shape.kind === 'axes') {
    const cx = x + w / 2;
    const cy = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(cx, y + h);
    ctx.lineTo(cx, y);
    ctx.moveTo(x, cy);
    ctx.lineTo(x + w, cy);
    ctx.stroke();
    drawArrowHead(ctx, cx, y + h, cx, y, shape.width);
    drawArrowHead(ctx, x, cy, x + w, cy, shape.width);
  } else if (shape.kind === 'heart') {
    const pts = getHeartOutlinePoints(x, y, w, h, 36);
    if (pts.length > 1) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      paintFill();
      ctx.stroke();
    }
  } else {
    const poly = getPolygonVertices(shape);
    if (poly && poly.length > 2) {
      ctx.beginPath();
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i].x, poly[i].y);
      }
      ctx.closePath();
      paintFill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawStickyNoteToCanvas(ctx: CanvasRenderingContext2D, note: StickyNoteItem): void {
  const pal = getStickyNotePalette(note.color);
  ctx.save();
  ctx.fillStyle = pal.bg;
  ctx.shadowColor = 'rgba(0,0,0,0.14)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(note.x, note.y, note.width, note.height, 8);
  } else {
    ctx.rect(note.x, note.y, note.width, note.height);
  }
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(0,0,0,0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (note.text) {
    ctx.fillStyle = note.textColor || pal.text;
    const styleStr = `${note.italic ? 'italic ' : ''}${note.bold ? '700 ' : '400 '}${note.fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.font = styleStr;
    ctx.textBaseline = 'top';
    ctx.textAlign = note.align ?? 'left';
    const lines = note.text.split('\n');
    const padX = 14;
    const textX =
      note.align === 'center'
        ? note.x + note.width / 2
        : note.align === 'right'
          ? note.x + note.width - padX
          : note.x + padX;
    lines.forEach((line, idx) => {
      const prefix = note.list && line.trim() ? '• ' : '';
      ctx.fillText(prefix + line, textX, note.y + 14 + idx * note.fontSize * 1.35, note.width - padX * 2);
    });
  }
  ctx.restore();
}

export function drawStudyTape(ctx: CanvasRenderingContext2D, tape: StudyTapeItem): void {
  const pal = getStudyTapePalette(tape.color);
  ctx.save();
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(tape.x, tape.y, tape.width, tape.height, 4);
  } else {
    ctx.rect(tape.x, tape.y, tape.width, tape.height);
  }
  ctx.clip();

  if (tape.revealed) {
    ctx.fillStyle = pal.hex;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(tape.x, tape.y, tape.width, tape.height);
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = pal.hex;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(tape.x + 0.5, tape.y + 0.5, tape.width - 1, tape.height - 1);
  } else {
    ctx.fillStyle = pal.hex;
    ctx.fillRect(tape.x, tape.y, tape.width, tape.height);
    ctx.strokeStyle = pal.stripe;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 4;
    for (let sx = tape.x - tape.height; sx < tape.x + tape.width + tape.height; sx += 14) {
      ctx.beginPath();
      ctx.moveTo(sx, tape.y + tape.height);
      ctx.lineTo(sx + tape.height, tape.y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

async function renderPageCompositeCanvas(
  page: PageData,
  pdfBytesMap: Map<string, Uint8Array>,
  scale = 2
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(page.width * scale);
  canvas.height = Math.round(page.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (page.isCover) {
    ctx.save();
    ctx.scale(scale, scale);
    drawCoverPageBackground(
      ctx,
      page.width,
      page.height,
      page.coverTitle ?? 'Untitled Notebook',
      page.coverColor ?? '#B6A993',
      page.coverStyle ?? 'classic-spine'
    );
    ctx.restore();
  } else if (page.pdfSourceId && page.pdfPageIndex) {
    const bytes = pdfBytesMap.get(page.pdfSourceId);
    if (bytes) {
      await renderPdfPageToCanvas(
        page.pdfSourceId,
        bytes,
        page.pdfPageIndex,
        canvas,
        page.width,
        page.height,
        scale
      );
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  } else {
    ctx.save();
    ctx.scale(scale, scale);
    drawPaperBackground(ctx, page.width, page.height, page.paperStyle, page.paperTone);
    ctx.restore();
  }

  ctx.save();
  ctx.scale(scale, scale);

  // Stickers & Sticky Notes
  for (const st of page.stickers ?? []) {
    drawStickerToCanvas(ctx, st);
  }
  for (const sn of page.stickyNotes ?? []) {
    drawStickyNoteToCanvas(ctx, sn);
  }

  // Images
  for (const img of page.images) {
    await new Promise<void>((resolve) => {
      const el = new Image();
      el.onload = () => {
        ctx.drawImage(el, img.x, img.y, img.width, img.height);
        resolve();
      };
      el.onerror = () => resolve();
      el.src = img.dataUrl;
    });
  }

  // Shapes & Strokes
  for (const shape of page.shapes) {
    drawShape(ctx, shape);
  }
  for (const stroke of page.strokes) {
    drawStroke(ctx, stroke);
  }

  // Texts
  for (const t of page.texts) {
    ctx.save();
    ctx.fillStyle = t.color;
    ctx.font = `${t.italic ? 'italic ' : ''}${t.bold ? '700 ' : ''}${t.fontSize}px ${getFontCssFamily(t.fontFamily)}`;
    ctx.textBaseline = 'top';
    ctx.textAlign = t.align ?? 'left';
    const lines = t.text.split('\n');
    lines.forEach((line, idx) => {
      const prefix = t.list && line.trim() ? '• ' : '';
      ctx.fillText(prefix + line, t.x, t.y + idx * t.fontSize * 1.35);
    });
    ctx.restore();
  }

  // Study Tape Active Recall Masks
  for (const tape of page.studyTapes ?? []) {
    drawStudyTape(ctx, tape);
  }

  ctx.restore();
  return canvas;
}

export async function exportNotebookToPdf(
  doc: NotebookDocument,
  pdfBytesMap: Map<string, Uint8Array>
): Promise<void> {
  if (doc.pages.length === 0) return;

  const first = doc.pages[0];
  const pdf = new jsPDF({
    orientation: first.width > first.height ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [first.width * 0.75, first.height * 0.75],
  });

  for (let i = 0; i < doc.pages.length; i++) {
    const page = doc.pages[i];
    const ptW = page.width * 0.75;
    const ptH = page.height * 0.75;
    if (i > 0) {
      pdf.addPage([ptW, ptH], page.width > page.height ? 'landscape' : 'portrait');
    }
    const composite = await renderPageCompositeCanvas(page, pdfBytesMap, 2);
    const dataUrl = composite.toDataURL('image/jpeg', 0.92);
    pdf.addImage(dataUrl, 'JPEG', 0, 0, ptW, ptH);
  }

  const safeName = doc.title.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '_') || 'Notebook';
  pdf.save(`${safeName}_annotated.pdf`);
}

export async function exportPageToPng(
  page: PageData,
  title: string,
  pageNumber: number,
  pdfBytesMap: Map<string, Uint8Array>
): Promise<void> {
  const composite = await renderPageCompositeCanvas(page, pdfBytesMap, 2);
  const url = composite.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  const safeName = title.replace(/\.pdf$/i, '').replace(/[^\w\- ]+/g, '_') || 'Notebook';
  a.download = `${safeName}_page_${pageNumber}.png`;
  a.click();
}
