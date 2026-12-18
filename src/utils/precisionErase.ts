import type { EraserMode, InkStroke, PageData, StrokePoint } from '../types/notes';
import { createId, hitTestShape, hitTestStroke } from './inkGeometry';
import { hitTestStudyTape } from './studyTape';

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function densifyPoints(points: StrokePoint[], maxStep = 5): StrokePoint[] {
  if (points.length <= 1) return points;
  const out: StrokePoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const d = dist(a, b);
    if (d > maxStep) {
      const steps = Math.ceil(d / maxStep);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          pressure: a.pressure + (b.pressure - a.pressure) * t,
        });
      }
    }
    out.push(b);
  }
  return out;
}

function splitStrokeByEraseCircle(
  stroke: InkStroke,
  cx: number,
  cy: number,
  effectiveRadius: number
): { touched: boolean; surviving: InkStroke[] } {
  const dense = densifyPoints(stroke.points, 5);
  if (dense.length === 0) return { touched: false, surviving: [] };

  const inside = dense.map((pt) => Math.hypot(pt.x - cx, pt.y - cy) <= effectiveRadius);
  if (!inside.some(Boolean)) {
    return { touched: false, surviving: [stroke] };
  }

  if (inside.every(Boolean)) {
    return { touched: true, surviving: [] };
  }

  const chunks: StrokePoint[][] = [];
  let current: StrokePoint[] = [];

  for (let i = 0; i < dense.length; i++) {
    if (!inside[i]) {
      current.push(dense[i]);
    } else if (current.length > 0) {
      if (current.length >= 2) {
        chunks.push(current);
      }
      current = [];
    }
  }
  if (current.length >= 2) {
    chunks.push(current);
  }

  const surviving = chunks.map((pts, idx) => ({
    ...stroke,
    id: idx === 0 ? stroke.id : createId('stroke'),
    points: pts,
  }));

  return { touched: true, surviving };
}

export function erasePageAtPoint(
  page: PageData,
  x: number,
  y: number,
  radius: number,
  mode: EraserMode
): { nextPage: PageData; changed: boolean } {
  const safeRadius = Math.max(4, radius);
  let changed = false;

  let nextStrokes: InkStroke[];
  if (mode === 'precision') {
    nextStrokes = [];
    for (const s of page.strokes) {
      const effectiveRadius = safeRadius + s.width * 0.35;
      if (!hitTestStroke(s, x, y, safeRadius)) {
        nextStrokes.push(s);
        continue;
      }
      const res = splitStrokeByEraseCircle(s, x, y, effectiveRadius);
      if (res.touched) {
        changed = true;
        for (const sub of res.surviving) {
          nextStrokes.push(sub);
        }
      } else {
        nextStrokes.push(s);
      }
    }
  } else {
    nextStrokes = page.strokes.filter((s) => {
      const hit = hitTestStroke(s, x, y, safeRadius);
      if (hit) changed = true;
      return !hit;
    });
  }

  const nextShapes = page.shapes.filter((sh) => {
    const hit = hitTestShape(sh, x, y, safeRadius);
    if (hit) changed = true;
    return !hit;
  });

  const nextStudyTapes = (page.studyTapes ?? []).filter((tape) => {
    const hit = hitTestStudyTape(tape, x, y, safeRadius);
    if (hit) changed = true;
    return !hit;
  });

  if (!changed) {
    return { nextPage: page, changed: false };
  }

  return {
    changed: true,
    nextPage: {
      ...page,
      strokes: nextStrokes,
      shapes: nextShapes,
      studyTapes: nextStudyTapes,
    },
  };
}
