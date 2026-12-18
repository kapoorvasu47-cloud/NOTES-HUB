import test from 'node:test';
import assert from 'node:assert/strict';
import { addAudioMarker, formatDurationMs, nextPlaybackRate } from './audioStorage';

test('formatDurationMs renders clean mm:ss timestamps', () => {
  assert.equal(formatDurationMs(0), '00:00');
  assert.equal(formatDurationMs(5200), '00:05');
  assert.equal(formatDurationMs(125400), '02:05');
});

test('nextPlaybackRate cycles through studio playback speeds', () => {
  assert.equal(nextPlaybackRate(1), 1.25);
  assert.equal(nextPlaybackRate(1.25), 1.5);
  assert.equal(nextPlaybackRate(1.5), 2);
  assert.equal(nextPlaybackRate(2), 1);
});

test('addAudioMarker inserts and sorts page markers chronologically', () => {
  const m1 = { id: 'a', pageId: 'p1', pageNumber: 1, timestampMs: 14000, label: 'p.1' };
  const m2 = { id: 'b', pageId: 'p2', pageNumber: 2, timestampMs: 4000, label: 'p.2' };
  const sorted = addAudioMarker([m1], m2);
  assert.deepEqual(
    sorted.map((m) => m.id),
    ['b', 'a']
  );
});
