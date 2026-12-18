import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STUDY_TAPE_COLOR,
  hitTestStudyTape,
  normalizeStudyTapeRect,
  setAllStudyTapesRevealed,
  toggleStudyTapeReveal,
} from './studyTape';

test('normalizeStudyTapeRect creates clamped tape bounds and ignores tiny taps', () => {
  assert.equal(normalizeStudyTapeRect(100, 100, 104, 104, 800, 1000), null);

  const rect = normalizeStudyTapeRect(260, 180, 100, 140, 800, 1000);
  assert.deepEqual(rect, { x: 100, y: 140, width: 160, height: 40 });
});

test('hitTestStudyTape and reveal helpers toggle active recall state cleanly', () => {
  const tapes = [
    {
      id: 'tape_1',
      x: 50,
      y: 80,
      width: 140,
      height: 32,
      color: DEFAULT_STUDY_TAPE_COLOR,
      revealed: false,
    },
    {
      id: 'tape_2',
      x: 50,
      y: 160,
      width: 140,
      height: 32,
      color: DEFAULT_STUDY_TAPE_COLOR,
      revealed: false,
    },
  ];

  assert.equal(hitTestStudyTape(tapes[0], 100, 95, 4), true);
  assert.equal(hitTestStudyTape(tapes[0], 250, 95, 4), false);

  const toggled = toggleStudyTapeReveal(tapes, 'tape_1');
  assert.equal(toggled[0].revealed, true);
  assert.equal(toggled[1].revealed, false);

  const revealedAll = setAllStudyTapesRevealed(toggled, true);
  assert.equal(revealedAll.every((t) => t.revealed === true), true);

  const coveredAll = setAllStudyTapesRevealed(revealedAll, false);
  assert.equal(coveredAll.every((t) => t.revealed === false), true);
});
