import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JEE_FORMULA_BANK,
  computeJeeScore,
  filterJeeFormulaCards,
  formatExamClock,
  formatJeeFormulaCardForPage,
} from './jeeMains.ts';

test('computeJeeScore calculates +4 / -1 NTA marking and accuracy', () => {
  const res = computeJeeScore({ correct: 18, wrong: 4, skipped: 3 });
  assert.equal(res.marks, 68);
  assert.equal(res.attempted, 22);
  assert.equal(res.accuracyPct, 82);

  const zero = computeJeeScore({ correct: 0, wrong: 0, skipped: 5 });
  assert.equal(zero.marks, 0);
  assert.equal(zero.accuracyPct, 0);
});

test('formatExamClock formats 3h exam timer cleanly with zero padding', () => {
  assert.equal(formatExamClock(10800), '03:00:00');
  assert.equal(formatExamClock(3665), '01:01:05');
  assert.equal(formatExamClock(-5), '00:00:00');
});

test('filterJeeFormulaCards searches across Physics, Chemistry, Maths, and Constants', () => {
  assert.equal(filterJeeFormulaCards('', 'all').length, JEE_FORMULA_BANK.length);
  const gauss = filterJeeFormulaCards('Gauss', 'physics');
  assert.equal(gauss.length, 1);
  assert.match(gauss[0].chapter, /Electrostatics/);

  const nernst = filterJeeFormulaCards('Nernst', 'all');
  assert.equal(nernst.length, 1);
  assert.equal(nernst[0].subject, 'chemistry');
});

test('formatJeeFormulaCardForPage formats readable study notes for stamping onto a page', () => {
  const card = JEE_FORMULA_BANK[0];
  const formatted = formatJeeFormulaCardForPage(card);
  assert.ok(formatted.startsWith(card.chapter));
  assert.ok(formatted.includes('1. '));
});
