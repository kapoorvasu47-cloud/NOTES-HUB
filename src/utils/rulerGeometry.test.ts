import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RULER_STATE,
  getRulerEdgeSegment,
  normalizeRulerAngle,
  snapPointToRulerEdge,
} from './rulerGeometry';

test('getRulerEdgeSegment computes horizontal top edge at 0 degrees', () => {
  const ruler = { ...DEFAULT_RULER_STATE, open: true, centerX: 300, centerY: 200, length: 400, thickness: 50, angleDeg: 0 };
  const edge = getRulerEdgeSegment(ruler);
  assert.equal(Math.round(edge.ax), 100);
  assert.equal(Math.round(edge.bx), 500);
  assert.equal(Math.round(edge.ay), 175);
  assert.equal(Math.round(edge.by), 175);
});

test('snapPointToRulerEdge snaps near points onto straightedge and leaves far points untouched', () => {
  const ruler = { ...DEFAULT_RULER_STATE, open: true, centerX: 300, centerY: 200, length: 400, thickness: 50, angleDeg: 0 };

  const near = snapPointToRulerEdge({ x: 240, y: 185 }, ruler, 24);
  assert.equal(near.snapped, true);
  assert.equal(Math.round(near.x), 240);
  assert.equal(Math.round(near.y), 173);

  const far = snapPointToRulerEdge({ x: 240, y: 400 }, ruler, 24);
  assert.equal(far.snapped, false);
  assert.equal(far.y, 400);
});

test('normalizeRulerAngle wraps smoothly inside (-180, 180]', () => {
  assert.equal(normalizeRulerAngle(195), -165);
  assert.equal(normalizeRulerAngle(-270), 90);
});
