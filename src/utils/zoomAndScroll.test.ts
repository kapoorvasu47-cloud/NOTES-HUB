import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPrecisionZoom,
  computeWheelZoomFactor,
  moderateWheelScrollDelta,
  stepZoomLevel,
} from './zoomAndScroll.ts';

test('clampPrecisionZoom preserves 4 decimals and prevents micro-step loss', () => {
  assert.equal(clampPrecisionZoom(0.9234), 0.9234);
  assert.equal(clampPrecisionZoom(0.01), 0.15);
  assert.equal(clampPrecisionZoom(25), 8.0);
  assert.equal(clampPrecisionZoom(Number.NaN), 1);
});

test('computeWheelZoomFactor zooms briskly on discrete mouse wheel notches', () => {
  const zoomIn = computeWheelZoomFactor(-100, 0);
  const zoomOut = computeWheelZoomFactor(100, 0);
  assert.ok(zoomIn > 1.3 && zoomIn < 1.58, `Expected crisp zoom-in factor, got ${zoomIn}`);
  assert.ok(zoomOut < 0.76 && zoomOut > 0.62, `Expected crisp zoom-out factor, got ${zoomOut}`);
  assert.equal(computeWheelZoomFactor(0, 0), 1);
});

test('moderateWheelScrollDelta tames fast mouse wheel flicks safely', () => {
  const fastFlick = moderateWheelScrollDelta(0, 240, 0);
  assert.ok(fastFlick.dy > 0 && fastFlick.dy < 130, `Expected damped dy, got ${fastFlick.dy}`);

  const fineTrackpad = moderateWheelScrollDelta(0, 10, 0);
  assert.equal(Math.round(fineTrackpad.dy * 10) / 10, 7.8);
});

test('stepZoomLevel steps smoothly upward and downward within bounds', () => {
  assert.ok(stepZoomLevel(0.92, 1) > 1.05);
  assert.ok(stepZoomLevel(0.92, -1) < 0.8);
});
