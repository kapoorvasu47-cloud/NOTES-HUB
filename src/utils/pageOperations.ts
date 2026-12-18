import type { PageData } from '../types/notes';
import { createId } from './inkGeometry';

export function clonePageForCopy(page: PageData): PageData {
  return {
    ...page,
    id: createId('page'),
    bookmarked: false,
    outlineTitle: undefined,
    strokes: page.strokes.map((s) => ({
      ...s,
      id: createId('stroke'),
      points: s.points.map((pt) => ({ ...pt })),
    })),
    shapes: page.shapes.map((sh) => ({
      ...sh,
      id: createId('shape'),
    })),
    texts: page.texts.map((t) => ({
      ...t,
      id: createId('txt'),
    })),
    images: page.images.map((im) => ({
      ...im,
      id: createId('img'),
    })),
    stickyNotes: (page.stickyNotes ?? []).map((sn) => ({
      ...sn,
      id: createId('sticky'),
    })),
    stickers: (page.stickers ?? []).map((st) => ({
      ...st,
      id: createId('sticker'),
    })),
    studyTapes: (page.studyTapes ?? []).map((tp) => ({
      ...tp,
      id: createId('tape'),
    })),
  };
}

export function rotatePage90(page: PageData, direction: 'cw' | 'ccw' = 'cw'): PageData {
  const oldW = page.width;
  const oldH = page.height;

  const transformPoint = (x: number, y: number): { x: number; y: number } => {
    if (direction === 'cw') {
      return { x: oldH - y, y: x };
    }
    return { x: y, y: oldW - x };
  };

  const rotateRect = <T extends { x: number; y: number; width: number; height: number }>(
    item: T
  ): T => {
    const topLeft =
      direction === 'cw'
        ? transformPoint(item.x, item.y + item.height)
        : transformPoint(item.x + item.width, item.y);
    return {
      ...item,
      x: topLeft.x,
      y: topLeft.y,
      width: item.height,
      height: item.width,
    };
  };

  return {
    ...page,
    width: oldH,
    height: oldW,
    strokes: page.strokes.map((s) => ({
      ...s,
      points: s.points.map((pt) => {
        const next = transformPoint(pt.x, pt.y);
        return { x: next.x, y: next.y, pressure: pt.pressure };
      }),
    })),
    shapes: page.shapes.map((sh) => {
      const p1 = transformPoint(sh.x1, sh.y1);
      const p2 = transformPoint(sh.x2, sh.y2);
      return {
        ...sh,
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
      };
    }),
    texts: page.texts.map((t) => {
      const next = transformPoint(t.x, t.y);
      return {
        ...t,
        x: next.x,
        y: next.y,
      };
    }),
    images: page.images.map(rotateRect),
    stickyNotes: (page.stickyNotes ?? []).map(rotateRect),
    stickers: (page.stickers ?? []).map(rotateRect),
    studyTapes: (page.studyTapes ?? []).map(rotateRect),
  };
}

export function snapValueToGrid(value: number, step = 12): number {
  return Math.round(value / step) * step;
}

export function movePageInList(
  pages: PageData[],
  pageId: string,
  direction: 'up' | 'down'
): PageData[] {
  const idx = pages.findIndex((p) => p.id === pageId);
  if (idx === -1) return pages;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= pages.length) return pages;
  const next = [...pages];
  const [moved] = next.splice(idx, 1);
  next.splice(targetIdx, 0, moved);
  return next;
}

