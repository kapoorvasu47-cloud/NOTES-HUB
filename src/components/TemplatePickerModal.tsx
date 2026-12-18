import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Check, FileText, RectangleHorizontal, RectangleVertical, X } from 'lucide-react';
import type { CoverStyle, PageOrientation, PaperStyle, PaperTone } from '../types/notes';
import { drawPaperBackground } from '../utils/exportDocument';
import {
  COVER_LAYOUT_LIST,
  EXPANDED_COVER_COLORS,
  PAPER_TEMPLATE_LIST,
  PAPER_TONE_OPTIONS,
  resolvePaperTone,
} from '../utils/templates';
import { CoverArtwork } from './CoverArtwork';

interface TemplatePickerModalProps {
  open: boolean;
  mode: 'create-notebook' | 'change-page' | 'edit-cover';
  initialTab: 'cover' | 'paper';
  initialTitle: string;
  initialPaperStyle: PaperStyle;
  initialPaperTone?: PaperTone;
  initialOrientation: PageOrientation;
  initialCoverColor: string;
  initialCoverStyle: CoverStyle;
  onClose: () => void;
  onApply: (config: {
    title: string;
    paperStyle: PaperStyle;
    paperTone: PaperTone;
    orientation: PageOrientation;
    coverColor: string;
    coverStyle: CoverStyle;
    includeCoverPage: boolean;
  }) => void;
}

const PAPER_CATEGORIES: Array<'Essentials' | 'Writing papers' | 'Planner & Creative'> = [
  'Essentials',
  'Writing papers',
  'Planner & Creative',
];

const PaperPreviewThumb: React.FC<{
  styleId: PaperStyle;
  toneId: PaperTone;
  orientation: PageOrientation;
}> = React.memo(({ styleId, toneId, orientation }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const w = orientation === 'landscape' ? 112 : 84;
  const h = orientation === 'landscape' ? 84 : 112;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const logicalW = orientation === 'landscape' ? 1056 : 816;
    const logicalH = orientation === 'landscape' ? 816 : 1056;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scale = w / logicalW;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    drawPaperBackground(ctx, logicalW, logicalH, styleId, toneId);
  }, [styleId, toneId, orientation, w, h]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${w}px`, height: `${h}px` }}
      className="rounded-md border border-black/15 shadow-xs block mx-auto"
    />
  );
});

export const TemplatePickerModal: React.FC<TemplatePickerModalProps> = ({
  open,
  mode,
  initialTab,
  initialTitle,
  initialPaperStyle,
  initialPaperTone,
  initialOrientation,
  initialCoverColor,
  initialCoverStyle,
  onClose,
  onApply,
}) => {
  const [activeTab, setActiveTab] = useState<'cover' | 'paper'>(initialTab);
  const [title, setTitle] = useState(initialTitle);
  const [paperStyle, setPaperStyle] = useState<PaperStyle>(initialPaperStyle);
  const [paperTone, setPaperTone] = useState<PaperTone>(() =>
    resolvePaperTone(initialPaperStyle, initialPaperTone)
  );
  const [orientation, setOrientation] = useState<PageOrientation>(initialOrientation);
  const [coverColor, setCoverColor] = useState(initialCoverColor);
  const [coverStyle, setCoverStyle] = useState<CoverStyle>(initialCoverStyle);
  const [includeCoverPage, setIncludeCoverPage] = useState(true);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setTitle(initialTitle);
    setPaperStyle(initialPaperStyle);
    setPaperTone(resolvePaperTone(initialPaperStyle, initialPaperTone));
    setOrientation(initialOrientation);
    setCoverColor(initialCoverColor);
    setCoverStyle(initialCoverStyle);
    setIncludeCoverPage(true);
  }, [
    open,
    initialTab,
    initialTitle,
    initialPaperStyle,
    initialPaperTone,
    initialOrientation,
    initialCoverColor,
    initialCoverStyle,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const modalTitle =
    mode === 'create-notebook'
      ? 'New Notebook'
      : mode === 'edit-cover'
        ? 'Customize Notebook Cover'
        : 'Change Page Template';

  const applyLabel =
    mode === 'create-notebook'
      ? 'Create Notebook'
      : mode === 'edit-cover'
        ? 'Save Changes'
        : 'Apply Template';

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    onApply({
      title: title.trim() || initialTitle || 'Untitled Notebook',
      paperStyle,
      paperTone,
      orientation,
      coverColor,
      coverStyle,
      includeCoverPage,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
      data-testid="template-picker-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
    >
      <form
        onSubmit={handleConfirm}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-[#1F2024] text-slate-100 border border-white/12 shadow-[0_24px_64px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-bold text-white truncate">{modalTitle}</h2>
            <div className="flex items-center bg-[#141518] p-0.5 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('cover')}
                className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  activeTab === 'cover'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Cover</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('paper')}
                className={`px-3 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  activeTab === 'paper'
                    ? 'bg-[#0A84FF] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Paper</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close template picker"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Title & Orientation Bar */}
        <div className="px-5 py-3 bg-[#18191D] border-b border-white/8 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {mode !== 'change-page' ? (
            <label className="flex-1 min-w-[200px] flex items-center gap-2.5">
              <span className="text-xs font-semibold text-slate-400 shrink-0">Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Notebook title..."
                aria-label="Notebook title"
                className="flex-1 h-8 px-3 rounded-lg bg-[#26272C] border border-white/12 text-xs text-white placeholder:text-slate-400 outline-none focus:border-[#0A84FF]"
              />
            </label>
          ) : (
            <div className="text-xs text-slate-300">
              Select paper tone, orientation, and ruling for this page.
            </div>
          )}

          <div className="flex items-center gap-2">
            {mode === 'create-notebook' && (
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 mr-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeCoverPage}
                  onChange={(e) => setIncludeCoverPage(e.target.checked)}
                  className="accent-[#0A84FF] w-3.5 h-3.5"
                />
                <span>Include Cover</span>
              </label>
            )}

            <div className="flex items-center bg-[#26272C] p-0.5 rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                aria-pressed={orientation === 'portrait'}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                  orientation === 'portrait'
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <RectangleVertical className="w-3.5 h-3.5" />
                <span>Portrait</span>
              </button>
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                aria-pressed={orientation === 'landscape'}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                  orientation === 'landscape'
                    ? 'bg-white/15 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <RectangleHorizontal className="w-3.5 h-3.5" />
                <span>Landscape</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto workspace-scroll p-5 space-y-5">
          {activeTab === 'cover' ? (
            <>
              {/* Cover Color Swatches */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cover Color
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {EXPANDED_COVER_COLORS.map((hex) => {
                    const selected = coverColor.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setCoverColor(hex)}
                        aria-label={`Cover color ${hex}`}
                        aria-pressed={selected}
                        className={`w-8 h-8 rounded-full border border-white/20 flex items-center justify-center transition-transform ${
                          selected ? 'ring-2 ring-[#0A84FF] ring-offset-2 ring-offset-[#1F2024] scale-110' : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: hex }}
                      >
                        {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cover Styles Grid */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cover Layout
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {COVER_LAYOUT_LIST.map((layout) => {
                    const selected = coverStyle === layout.id;
                    return (
                      <button
                        key={layout.id}
                        type="button"
                        data-testid={`cover-style-${layout.id}`}
                        onClick={() => setCoverStyle(layout.id)}
                        className={`group p-2 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-[#0A84FF] bg-[#0A84FF]/12 ring-1 ring-[#0A84FF]'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                        }`}
                      >
                        <CoverArtwork
                          title={title.trim() || 'Notebook'}
                          coverColor={coverColor}
                          coverStyle={layout.id}
                          upright
                        />
                        <div className="mt-2 text-center text-[11px] font-medium text-slate-200 truncate">
                          {layout.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Paper Tone Selector */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Paper Tone
                </div>
                <div className="grid grid-cols-3 gap-2.5 max-w-md">
                  {PAPER_TONE_OPTIONS.map((tone) => {
                    const selected = paperTone === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        data-testid={`paper-tone-${tone.id}`}
                        onClick={() => setPaperTone(tone.id)}
                        className={`h-10 px-3 rounded-xl border flex items-center gap-2 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-[#0A84FF] bg-[#0A84FF]/15 text-white'
                            : 'border-white/12 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: tone.bg }}
                        />
                        <span className="truncate">{tone.label.replace(' Paper', '')}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper Templates Grouped by Category */}
              {PAPER_CATEGORIES.map((category) => {
                const items = PAPER_TEMPLATE_LIST.filter((t) => t.category === category);
                return (
                  <div key={category} className="space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {category}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                      {items.map((tpl) => {
                        const selected = paperStyle === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            data-testid={`paper-template-${tpl.id}`}
                            onClick={() => setPaperStyle(tpl.id)}
                            className={`p-2 rounded-xl border flex flex-col items-center gap-2 transition-all ${
                              selected
                                ? 'border-[#0A84FF] bg-[#0A84FF]/14 ring-1 ring-[#0A84FF]'
                                : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
                            }`}
                          >
                            <PaperPreviewThumb
                              styleId={tpl.id}
                              toneId={paperTone}
                              orientation={orientation}
                            />
                            <span className="text-[11px] font-medium text-slate-200 truncate max-w-full">
                              {tpl.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 bg-[#18191D] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-full bg-white/10 hover:bg-white/16 text-xs font-medium text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-testid="template-modal-apply-btn"
            className="h-9 px-5 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-xs font-semibold text-white shadow-sm"
          >
            {applyLabel}
          </button>
        </div>
      </form>
    </div>
  );
};
