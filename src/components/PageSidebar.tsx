import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Bookmark, FilePlus2, Trash2 } from 'lucide-react';
import type { PageData, WorkspaceTheme } from '../types/notes';
import {
  drawCoverPageBackground,
  drawPaperBackground,
  drawShape,
  drawStickyNoteToCanvas,
  drawStroke,
} from '../utils/exportDocument';
import { getFontCssFamily } from '../utils/handwritingFonts';
import { renderPdfPageToCanvas } from '../utils/pdfEngine';
import { drawStickerToCanvas } from '../utils/stickers';

interface PageSidebarProps {
  pages: PageData[];
  activePageId: string;
  notebookTitle?: string;
  theme: WorkspaceTheme;
  pdfBytesMap: Map<string, Uint8Array>;
  onSelectPage: (pageId: string) => void;
  onAddPageAfter: (index: number) => void;
  onDeletePage: (pageId: string) => void;
  onMovePage?: (pageId: string, direction: 'up' | 'down') => void;
}

const PageThumbnailCanvas: React.FC<{
  page: PageData;
  notebookTitle?: string;
  pdfBytes: Uint8Array | null;
  eager: boolean;
}> = React.memo(({ page, notebookTitle, pdfBytes, eager }) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const bgRef = useRef<HTMLCanvasElement | null>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(eager);

  const thumbW = 124;
  const thumbH = Math.round((page.height / page.width) * thumbW);
  const scale = thumbW / page.width;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setVisible(true);
        }
      },
      { rootMargin: '250px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const canvas = bgRef.current;
    if (!canvas) return;
    if (page.pdfSourceId && page.pdfPageIndex && pdfBytes) {
      renderPdfPageToCanvas(
        page.pdfSourceId,
        pdfBytes,
        page.pdfPageIndex,
        canvas,
        thumbW,
        thumbH,
        1.5
      ).catch(() => {});
    } else {
      canvas.width = thumbW * 1.5;
      canvas.height = thumbH * 1.5;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(1.5 * scale, 0, 0, 1.5 * scale, 0, 0);
        if (page.isCover) {
          drawCoverPageBackground(
            ctx,
            page.width,
            page.height,
            page.coverTitle ?? notebookTitle ?? 'Untitled Notebook',
            page.coverColor ?? '#B6A993',
            page.coverStyle ?? 'classic-spine'
          );
        } else {
          drawPaperBackground(ctx, page.width, page.height, page.paperStyle, page.paperTone);
        }
      }
    }
  }, [
    visible,
    page.id,
    page.isCover,
    page.coverTitle,
    page.coverColor,
    page.coverStyle,
    notebookTitle,
    page.paperStyle,
    page.paperTone,
    page.pdfSourceId,
    page.pdfPageIndex,
    page.width,
    page.height,
    pdfBytes,
    thumbW,
    thumbH,
    scale,
  ]);

  useEffect(() => {
    if (!visible) return;
    const canvas = inkRef.current;
    if (!canvas) return;
    canvas.width = thumbW * 1.5;
    canvas.height = thumbH * 1.5;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(1.5 * scale, 0, 0, 1.5 * scale, 0, 0);
    ctx.clearRect(0, 0, page.width, page.height);
    for (const shape of page.shapes) {
      drawShape(ctx, shape);
    }
    for (const st of page.stickers ?? []) {
      drawStickerToCanvas(ctx, st);
    }
    for (const note of page.stickyNotes ?? []) {
      drawStickyNoteToCanvas(ctx, note);
    }
    for (const stroke of page.strokes) {
      drawStroke(ctx, stroke);
    }
    for (const t of page.texts) {
      ctx.save();
      ctx.fillStyle = t.color;
      ctx.font = `${t.italic ? 'italic ' : ''}${t.bold ? '700 ' : ''}${t.fontSize}px ${getFontCssFamily(t.fontFamily)}`;
      ctx.textBaseline = 'top';
      t.text.split('\n').forEach((line, idx) => {
        ctx.fillText(line, t.x, t.y + idx * t.fontSize * 1.35);
      });
      ctx.restore();
    }
  }, [
    visible,
    page.strokes,
    page.shapes,
    page.texts,
    page.stickers,
    page.stickyNotes,
    page.width,
    page.height,
    thumbW,
    thumbH,
    scale,
  ]);

  return (
    <div
      ref={wrapRef}
      className="relative overflow-hidden rounded-sm bg-white"
      style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
    >
      <canvas ref={bgRef} className="absolute inset-0 w-full h-full block" />
      <canvas ref={inkRef} className="absolute inset-0 w-full h-full block" />
    </div>
  );
});

export const PageSidebar: React.FC<PageSidebarProps> = React.memo(({
  pages,
  activePageId,
  notebookTitle,
  theme,
  pdfBytesMap,
  onSelectPage,
  onAddPageAfter,
  onDeletePage,
  onMovePage,
}) => {
  const [filter, setFilter] = useState<'all' | 'bookmarks' | 'outline'>('all');
  const isNavy = theme === 'navy';

  const indexedPages = useMemo(() => {
    const mapped = pages.map((page, index) => ({ page, index }));
    if (filter === 'bookmarks') return mapped.filter((item) => Boolean(item.page.bookmarked));
    if (filter === 'outline') return mapped.filter((item) => Boolean(item.page.outlineTitle));
    return mapped;
  }, [pages, filter]);

  const bookmarkCount = useMemo(() => pages.filter((p) => p.bookmarked).length, [pages]);
  const outlineCount = useMemo(() => pages.filter((p) => p.outlineTitle).length, [pages]);

  return (
    <aside
      aria-label="Page thumbnails"
      className={`w-48 shrink-0 flex flex-col border-r overflow-hidden select-none ${
        isNavy
          ? 'bg-[#16181D] border-white/10 text-slate-200'
          : 'bg-[#EBECEF] border-slate-300 text-slate-800'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3 py-2.5 border-b text-xs font-semibold ${
          isNavy ? 'border-white/10 text-slate-300' : 'border-slate-300 text-slate-700'
        }`}
      >
        <span>Pages ({pages.length})</span>
        <button
          type="button"
          onClick={() => onAddPageAfter(pages.length - 1)}
          aria-label="Add blank page at end"
          title="Add blank page"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
            isNavy ? 'hover:bg-white/10 text-blue-300' : 'hover:bg-slate-200 text-blue-700'
          }`}
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>

      {/* Filter Tabs: All / Saved / Outline */}
      <div
        className={`px-2 py-1.5 border-b grid grid-cols-3 gap-1 text-[10px] font-medium ${
          isNavy ? 'border-white/8 bg-[#121419]' : 'border-slate-300/70 bg-[#E3E5E9]'
        }`}
      >
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'bookmarks', label: bookmarkCount > 0 ? `Saved (${bookmarkCount})` : 'Saved' },
            { id: 'outline', label: outlineCount > 0 ? `Outline (${outlineCount})` : 'Outline' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`py-1 px-1 rounded truncate transition-colors ${
              filter === tab.id
                ? isNavy
                  ? 'bg-[#1D396C] text-white'
                  : 'bg-white text-slate-900 shadow-2xs'
                : isNavy
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto workspace-scroll p-3 space-y-3">
        {indexedPages.length === 0 ? (
          <div className="py-8 px-2 text-center text-[11px] opacity-60">
            {filter === 'bookmarks'
              ? 'No bookmarked pages yet.'
              : 'No outline sections added yet.'}
          </div>
        ) : (
          indexedPages.map(({ page, index }) => {
            const isActive = page.id === activePageId;
            const pdfBytes = page.pdfSourceId ? pdfBytesMap.get(page.pdfSourceId) ?? null : null;

            return (
              <div key={page.id} className="group relative flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => onSelectPage(page.id)}
                  aria-label={`Jump to page ${index + 1}`}
                  className={`relative p-1 rounded-md border transition-all ${
                    isActive
                      ? 'border-blue-500 ring-2 ring-blue-500/40 shadow-md'
                      : isNavy
                        ? 'border-white/15 hover:border-white/40'
                        : 'border-slate-300 hover:border-slate-500'
                  }`}
                >
                  <PageThumbnailCanvas
                    page={page}
                    notebookTitle={notebookTitle}
                    pdfBytes={pdfBytes}
                    eager={index < 8}
                  />
                  {page.bookmarked && (
                    <span
                      aria-label="Bookmarked page"
                      className="absolute top-1.5 right-1.5 p-0.5 rounded bg-slate-900/75 text-amber-400 shadow-xs"
                    >
                      <Bookmark className="w-3 h-3 fill-amber-400" />
                    </span>
                  )}
                </button>

                {page.outlineTitle && (
                  <div
                    title={page.outlineTitle}
                    className={`mt-1 max-w-[124px] truncate text-[10px] font-medium ${
                      isNavy ? 'text-blue-300' : 'text-blue-700'
                    }`}
                  >
                    {page.outlineTitle}
                  </div>
                )}

                <div className="mt-1 flex items-center gap-1.5">
                  <span
                    className={`text-xs tabular-nums ${
                      isActive
                        ? isNavy
                          ? 'text-blue-400 font-semibold'
                          : 'text-blue-700 font-semibold'
                        : isNavy
                          ? 'text-slate-400'
                          : 'text-slate-600'
                    }`}
                  >
                    {index + 1}
                  </span>

                  {filter === 'all' && onMovePage && pages.length > 1 && (
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => onMovePage(page.id, 'up')}
                        aria-label={`Move page ${index + 1} up`}
                        title="Move page up"
                        className="p-0.5 rounded hover:bg-white/10 disabled:opacity-25"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={index === pages.length - 1}
                        onClick={() => onMovePage(page.id, 'down')}
                        aria-label={`Move page ${index + 1} down`}
                        title="Move page down"
                        className="p-0.5 rounded hover:bg-white/10 disabled:opacity-25"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeletePage(page.id)}
                      aria-label={`Delete page ${index + 1}`}
                      title={`Delete page ${index + 1}`}
                      className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded transition-opacity ${
                        isNavy ? 'text-slate-400 hover:text-red-400' : 'text-slate-500 hover:text-red-600'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
});
