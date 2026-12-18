import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import {
  STICKER_CATALOG,
  STICKER_CATEGORIES,
  drawStickerToCanvas,
  getStickerEntry,
  type StickerCatalogEntry,
  type StickerCategory,
} from '../utils/stickers';

interface StickersPopoverProps {
  recentStickerIds: string[];
  onPickSticker: (entry: StickerCatalogEntry) => void;
}

const StickerPreview: React.FC<{ entry: StickerCatalogEntry; size?: number }> = ({
  entry,
  size = 46,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const pad = 4;
    const box = size - pad * 2;
    const scale = Math.min(box / entry.defaultWidth, box / entry.defaultHeight);
    const dw = entry.defaultWidth * scale;
    const dh = entry.defaultHeight * scale;
    const dx = (size - dw) / 2;
    const dy = (size - dh) / 2;

    drawStickerToCanvas(ctx, {
      x: dx,
      y: dy,
      width: dw,
      height: dh,
      stickerId: entry.id,
      label: entry.label,
    });
  }, [entry, size]);

  return <canvas ref={canvasRef} style={{ width: `${size}px`, height: `${size}px` }} className="block" />;
};

export const StickersPopover: React.FC<StickersPopoverProps> = ({
  recentStickerIds,
  onPickSticker,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | StickerCategory>('All');

  const recentEntries = useMemo(
    () =>
      recentStickerIds
        .map((id) => getStickerEntry(id))
        .filter((e): e is StickerCatalogEntry => Boolean(e))
        .slice(0, 4),
    [recentStickerIds]
  );

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STICKER_CATALOG.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (q && !item.label.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [query, activeCategory]);

  return (
    <div
      role="dialog"
      aria-label="Stickers library"
      data-testid="stickers-popover"
      onClick={(e) => e.stopPropagation()}
      className="w-72 sm:w-80 rounded-2xl bg-[#272729] text-slate-100 border border-white/12 shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-3 space-y-2.5"
    >
      <div className="flex items-center gap-2 h-8 px-2.5 rounded-lg bg-[#1D1E22] border border-white/10">
        <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search stickers..."
          aria-label="Search stickers"
          className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
        />
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
        {(['All', ...STICKER_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCategory(cat)}
            className={`px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
              activeCategory === cat
                ? 'bg-[#0A84FF] text-white'
                : 'bg-white/6 text-slate-300 hover:bg-white/12'
            }`}
          >
            {cat === 'All' ? 'All' : cat.split(' ')[0]}
          </button>
        ))}
      </div>

      {/* Recently Used Strip */}
      {activeCategory === 'All' && !query.trim() && recentEntries.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Recently Used
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {recentEntries.map((entry) => (
              <button
                key={`recent-${entry.id}`}
                type="button"
                onClick={() => onPickSticker(entry)}
                title={entry.label}
                aria-label={`Insert ${entry.label} sticker`}
                className="h-14 rounded-xl bg-white/6 hover:bg-white/14 border border-white/8 flex items-center justify-center transition-transform hover:scale-105"
              >
                <StickerPreview entry={entry} size={40} />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {activeCategory === 'All' ? 'Study & Planner Pack' : activeCategory}
        </div>
        {filteredCatalog.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">No matching stickers.</div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5 max-h-52 overflow-y-auto workspace-scroll pr-0.5">
            {filteredCatalog.map((entry) => (
              <button
                key={entry.id}
                type="button"
                data-testid={`sticker-item-${entry.id}`}
                onClick={() => onPickSticker(entry)}
                title={entry.label}
                aria-label={`Insert ${entry.label} sticker`}
                className="h-16 rounded-xl bg-white/6 hover:bg-white/15 border border-white/8 flex flex-col items-center justify-center gap-0.5 p-1 transition-transform hover:scale-[1.03]"
              >
                <StickerPreview entry={entry} size={40} />
                <span className="text-[9px] text-slate-300 truncate max-w-full leading-none">
                  {entry.label.split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
