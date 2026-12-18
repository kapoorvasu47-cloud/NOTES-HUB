import test from 'node:test';
import assert from 'node:assert/strict';
import type { PageData } from '../types/notes';
import { erasePageAtPoint } from './precisionErase';

function buildTestPage(): PageData {
  return {
    id: 'pg_1',
    width: 800,
    height: 1000,
    paperStyle: 'blank',
    strokes: [
      {
        id: 'stroke_long',
        tool: 'pen',
        color: '#1E293B',
        width: 4,
        opacity: 1,
        points: [
          { x: 50, y: 100, pressure: 0.5 },
          { x: 250, y: 100, pressure: 0.5 },
        ],
      },
      {
        id: 'stroke_far',
        tool: 'pen',
        color: '#1E293B',
        width: 4,
        opacity: 1,
        points: [
          { x: 50, y: 500, pressure: 0.5 },
          { x: 150, y: 500, pressure: 0.5 },
        ],
      },
    ],
    shapes: [
      {
        id: 'shape_line',
        kind: 'line',
        color: '#2563EB',
        width: 3,
        x1: 300,
        y1: 300,
        x2: 400,
        y2: 300,
      },
    ],
    texts: [],
    images: [],
  };
}

test('stroke eraser removes whole hit stroke and hit shape while leaving untouched strokes', () => {
  const page = buildTestPage();
  const res1 = erasePageAtPoint(page, 150, 100, 12, 'stroke');
  assert.equal(res1.changed, true);
  assert.equal(res1.nextPage.strokes.length, 1);
  assert.equal(res1.nextPage.strokes[0].id, 'stroke_far');

  const res2 = erasePageAtPoint(res1.nextPage, 350, 300, 12, 'stroke');
  assert.equal(res2.changed, true);
  assert.equal(res2.nextPage.shapes.length, 0);
});

test('precision eraser splits a long stroke into left and right segments around the tip', () => {
  const page = buildTestPage();
  const res = erasePageAtPoint(page, 150, 100, 16, 'precision');
  assert.equal(res.changed, true);
  // stroke_long splits into 2 surviving sub-strokes + stroke_far = 3 strokes
  assert.equal(res.nextPage.strokes.length, 3);
  const leftSeg = res.nextPage.strokes[0];
  const rightSeg = res.nextPage.strokes[1];
  assert.ok(leftSeg.points.every((p) => p.x < 135));
  assert.ok(rightSeg.points.every((p) => p.x > 165));
  assert.notEqual(leftSeg.id, rightSeg.id);
  assert.equal(res.nextPage.strokes[2].id, 'stroke_far');
});

test('erasePageAtPoint returns unchanged page when nothing is hit', () => {
  const page = buildTestPage();
  const res = erasePageAtPoint(page, 700, 900, 12, 'precision');
  assert.equal(res.changed, false);
  assert.equal(res.nextPage, page);
});
