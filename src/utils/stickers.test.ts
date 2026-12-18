import test from 'node:test';
import assert from 'node:assert/strict';
import { getStickerEntry, STICKER_CATALOG } from './stickers';
import { getStickyNotePalette, STICKY_NOTE_COLORS } from './stickyNotes';

test('STICKER_CATALOG includes default recent sticker IDs and valid dimensions', () => {
  for (const id of ['sticky-cream', 'sticker-cloud', 'sticker-book', 'sticker-badge-100']) {
    const entry = getStickerEntry(id);
    assert.ok(entry, `Expected sticker ${id} to exist`);
    assert.ok(entry.defaultWidth > 0 && entry.defaultHeight > 0);
  }
  assert.ok(STICKER_CATALOG.length >= 12);
});

test('getStickyNotePalette provides matching swatch and accessible text contrast for custom colors', () => {
  const butter = getStickyNotePalette(STICKY_NOTE_COLORS[0].bg);
  assert.equal(butter.bg, '#FEF08A');
  assert.equal(butter.text, '#1E293B');

  const darkCustom = getStickyNotePalette('#1E293B');
  assert.equal(darkCustom.text, '#F8FAFC');

  const lightCustom = getStickyNotePalette('#FFFFFF');
  assert.equal(lightCustom.text, '#1E293B');
});
