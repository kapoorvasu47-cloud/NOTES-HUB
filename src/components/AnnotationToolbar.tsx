import React, { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Eraser,
  FilePlus2,
  Hand,
  ImagePlus,
  Lasso,
  MoreHorizontal,
  PanelLeft,
  Pen,
  Search,
  Shapes,
  Sparkles,
  Sticker,
  StickyNote,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  HandwritingFontId,
  LaserMode,
  NeatWritingMode,
  ToolType,
  WorkspaceTheme,
} from '../types/notes';
import { HANDWRITING_FONTS } from '../utils/handwritingFonts';
import {
  normalizeSmoothingStrength,
  type SmoothingLevel,
} from '../utils/handwritingBeautifier';
import type { StickerCatalogEntry } from '../utils/stickers';
import { StickersPopover } from './StickersPopover';

interface AnnotationToolbarProps {
  theme: WorkspaceTheme;
  activeTool: ToolType;
  laserMode: LaserMode;
  smoothingLevel: SmoothingLevel;
  holdToShape: boolean;
  scratchOutToErase: boolean;
  neatWritingMode: NeatWritingMode;
  handwritingFont: HandwritingFontId;
  hasStrokesOnPage: boolean;
  isConvertingHandwriting: boolean;
  isBookmarked: boolean;
  sidebarOpen: boolean;
  moreMenuOpen: boolean;
  recentStickerIds: string[];
  onSelectTool: (tool: ToolType) => void;
  onChangeLaserMode: (mode: LaserMode) => void;
  onPickSticker: (entry: StickerCatalogEntry) => void;
  onChangeSmoothingLevel: (level: SmoothingLevel) => void;
  onToggleHoldToShape: () => void;
  onToggleScratchOutToErase: () => void;
  onChangeNeatWritingMode: (mode: NeatWritingMode) => void;
  onChangeHandwritingFont: (font: HandwritingFontId) => void;
  onBeautifyPage: () => void;
  onConvertPageToFont: () => void;
  onToggleBookmark: () => void;
  onToggleSidebar: () => void;
  onToggleSearch: () => void;
  onAddPage: () => void;
  onInsertImage: () => void;
  onExportPdf: () => void;
  onExportPng: () => void;
  onToggleMoreMenu: () => void;
}

export const AnnotationToolbar: React.FC<AnnotationToolbarProps> = React.memo(({
  theme,
  activeTool,
  laserMode,
  smoothingLevel,
  holdToShape,
  scratchOutToErase,
  neatWritingMode,
  handwritingFont,
  hasStrokesOnPage,
  isConvertingHandwriting,
  isBookmarked,
  sidebarOpen,
  moreMenuOpen,
  recentStickerIds,
  onSelectTool,
  onChangeLaserMode,
  onPickSticker,
  onChangeSmoothingLevel,
  onToggleHoldToShape,
  onToggleScratchOutToErase,
  onChangeNeatWritingMode,
  onChangeHandwritingFont,
  onBeautifyPage,
  onConvertPageToFont,
  onToggleBookmark,
  onToggleSidebar,
  onToggleSearch,
  onAddPage,
  onInsertImage,
  onExportPdf,
  onExportPng,
  onToggleMoreMenu,
}) => {
  const [openMenu, setOpenMenu] = useState<'neat' | 'stickers' | 'laser' | 'export' | null>(null);
  const isNavy = theme === 'navy';
  const smoothValue = normalizeSmoothingStrength(smoothingLevel);

  const isPenGroupActive =
    activeTool === 'pen' || activeTool === 'fountain' || activeTool === 'highlighter';

  const toolBtnClass = (isActive: boolean) =>
    `h-7 w-7 sm:h-8 sm:w-8 rounded-lg inline-flex items-center justify-center transition-colors shrink-0 ${
      isActive
        ? isNavy
          ? 'bg-[#DCE6F5] text-[#162C54] shadow-sm'
          : 'bg-slate-900 text-white shadow-sm'
        : isNavy
          ? 'text-blue-100 hover:bg-white/12'
          : 'text-slate-700 hover:bg-black/8'
    }`;

  const iconBtnClass = () =>
    `h-7 w-7 sm:h-8 sm:w-8 rounded-lg inline-flex items-center justify-center transition-colors shrink-0 ${
      isNavy ? 'text-blue-100 hover:bg-white/12' : 'text-slate-700 hover:bg-black/8'
    }`;

  return (
    <div
      role="toolbar"
      aria-label="Annotation tools"
      className={`h-11 px-1.5 sm:px-3 flex items-center justify-between gap-1 sm:gap-2 select-none shrink-0 relative z-30 ${
        isNavy
          ? 'bg-[#1D396C] text-white border-b border-black/25'
          : 'bg-[#F3F4F6] text-slate-800 border-b border-slate-300'
      }`}
    >
      {/* Left: Sidebar, Search, Neat Ink, Bookmark */}
      <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle page thumbnails sidebar"
          aria-pressed={sidebarOpen}
          title="Thumbnails"
          className={toolBtnClass(sidebarOpen)}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleSearch}
          aria-label="Search document"
          title="Search"
          className={iconBtnClass()}
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Neat Ink & Handwriting Popover */}
        <div className="relative">
          <button
            type="button"
            data-testid="neat-writing-trigger"
            onClick={() => setOpenMenu((prev) => (prev === 'neat' ? null : 'neat'))}
            aria-label="Neat handwriting and auto-font options"
            aria-expanded={openMenu === 'neat'}
            title="Neat Writing & Auto Font"
            className={toolBtnClass(neatWritingMode !== 'off' && openMenu === 'neat')}
          >
            <Wand2 className={`w-4 h-4 ${isConvertingHandwriting ? 'animate-pulse text-amber-300' : ''}`} />
          </button>

          {openMenu === 'neat' && (
            <div
              data-testid="neat-writing-menu"
              className="fixed mt-2 left-4 w-80 bg-white text-slate-800 border border-slate-200 rounded-xl shadow-2xl p-3.5 z-50 space-y-3.5"
            >
              <div>
                <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                  While Writing With Pen
                </div>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
                  {(
                    [
                      { id: 'off', label: 'Off' },
                      { id: 'ink', label: 'Neat Ink' },
                      { id: 'font', label: 'Auto Font' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      data-testid={`neat-mode-${mode.id}`}
                      onClick={() => onChangeNeatWritingMode(mode.id)}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors ${
                        neatWritingMode === mode.id
                          ? 'bg-white text-[#1D396C] shadow-sm font-semibold'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                  Handwriting Font Style
                </div>
                <div className="grid grid-cols-1 gap-1">
                  {HANDWRITING_FONTS.map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => onChangeHandwritingFont(font.id)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                        handwritingFont === font.id
                          ? 'bg-blue-50 border-blue-400 text-blue-900'
                          : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-xs font-medium">{font.label}</span>
                      <span className="text-sm text-slate-600" style={{ fontFamily: font.cssFamily }}>
                        Clean Notes
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                  <span>Stroke Smoothness</span>
                  <span className="font-mono text-blue-700 tabular-nums">{smoothValue} / 500</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={500}
                  step={10}
                  value={smoothValue}
                  aria-label="Writing smoothness level 0 to 500"
                  onChange={(e) => onChangeSmoothingLevel(Number(e.target.value))}
                  className="w-full accent-[#1D396C] cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer">
                  <span>Scratch-out scribble to erase</span>
                  <input
                    type="checkbox"
                    checked={scratchOutToErase}
                    onChange={onToggleScratchOutToErase}
                    className="accent-blue-600 w-3.5 h-3.5"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs text-slate-700 cursor-pointer">
                  <span>Hold pen to snap shapes</span>
                  <input
                    type="checkbox"
                    checked={holdToShape}
                    onChange={onToggleHoldToShape}
                    className="accent-blue-600 w-3.5 h-3.5"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={!hasStrokesOnPage}
                  onClick={() => {
                    onBeautifyPage();
                    setOpenMenu(null);
                  }}
                  className="py-2 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-800 text-[11px] font-semibold"
                >
                  Smooth Page Ink
                </button>
                <button
                  type="button"
                  disabled={!hasStrokesOnPage || isConvertingHandwriting}
                  onClick={() => {
                    onConvertPageToFont();
                    setOpenMenu(null);
                  }}
                  className="py-2 px-2.5 rounded-lg bg-[#1D396C] hover:bg-[#162C54] disabled:opacity-40 text-white text-[11px] font-semibold"
                >
                  Page → Neat Font
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleBookmark}
          aria-label={isBookmarked ? 'Remove page bookmark' : 'Bookmark page'}
          aria-pressed={isBookmarked}
          title={isBookmarked ? 'Bookmarked' : 'Bookmark Page'}
          className={iconBtnClass()}
        >
          <Bookmark
            className={`w-4 h-4 ${isBookmarked ? 'fill-amber-400 text-amber-400' : ''}`}
          />
        </button>
      </div>

      {/* Center: Clean Goodnotes Icon Tool Strip */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 min-w-0 flex-1 justify-start sm:justify-center overflow-x-auto no-scrollbar py-0.5 px-0.5">
        <button
          type="button"
          onClick={() => {
            onSelectTool('lasso');
            setOpenMenu(null);
          }}
          aria-label="Lasso select"
          aria-pressed={activeTool === 'lasso'}
          title="Lasso Select"
          className={toolBtnClass(activeTool === 'lasso')}
        >
          <Lasso className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTool(isPenGroupActive ? activeTool : 'pen');
            setOpenMenu(null);
          }}
          aria-label="Pen tool"
          aria-pressed={isPenGroupActive}
          title="Pen / Fountain / Highlighter"
          className={toolBtnClass(isPenGroupActive)}
        >
          <Pen className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTool('eraser');
            setOpenMenu(null);
          }}
          aria-label="Eraser"
          aria-pressed={activeTool === 'eraser'}
          title="Eraser"
          className={toolBtnClass(activeTool === 'eraser')}
        >
          <Eraser className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTool('text');
            setOpenMenu(null);
          }}
          aria-label="Text tool"
          aria-pressed={activeTool === 'text'}
          title="Text"
          className={toolBtnClass(activeTool === 'text')}
        >
          <Type className="w-4 h-4" />
        </button>

        {/* Stickers Tool + Popover */}
        <div className="relative">
          <button
            type="button"
            data-testid="stickers-tool-btn"
            onClick={() => {
              onSelectTool('sticker');
              setOpenMenu((prev) => (prev === 'stickers' ? null : 'stickers'));
            }}
            aria-label="Stickers"
            aria-pressed={activeTool === 'sticker'}
            aria-expanded={openMenu === 'stickers'}
            title="Stickers"
            className={toolBtnClass(activeTool === 'sticker' || openMenu === 'stickers')}
          >
            <Sticker className="w-4 h-4" />
          </button>

          {openMenu === 'stickers' && (
            <div className="fixed mt-2 z-50" style={{ transform: 'translateX(-42%)' }}>
              <StickersPopover
                recentStickerIds={recentStickerIds}
                onPickSticker={(entry) => {
                  onPickSticker(entry);
                  setOpenMenu(null);
                }}
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onInsertImage();
            setOpenMenu(null);
          }}
          aria-label="Insert image"
          title="Image"
          className={iconBtnClass()}
        >
          <ImagePlus className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectTool('shape');
            setOpenMenu(null);
          }}
          aria-label="Shapes tool"
          aria-pressed={activeTool === 'shape'}
          title="Shapes"
          className={toolBtnClass(activeTool === 'shape')}
        >
          <Shapes className="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="sticky-note-tool-btn"
          onClick={() => {
            onSelectTool('sticky-note');
            setOpenMenu(null);
          }}
          aria-label="Sticky notes tool"
          aria-pressed={activeTool === 'sticky-note'}
          title="Sticky Notes"
          className={toolBtnClass(activeTool === 'sticky-note')}
        >
          <StickyNote className="w-4 h-4" />
        </button>

        {/* Laser Pointer + Dot/Line Popover */}
        <div className="relative">
          <button
            type="button"
            data-testid="laser-tool-btn"
            onClick={() => {
              if (activeTool === 'laser') {
                setOpenMenu((prev) => (prev === 'laser' ? null : 'laser'));
              } else {
                onSelectTool('laser');
                setOpenMenu('laser');
              }
            }}
            aria-label="Laser pointer"
            aria-pressed={activeTool === 'laser'}
            aria-expanded={openMenu === 'laser'}
            title="Laser Pointer (Dot / Line)"
            className={`h-8 px-1.5 rounded-lg inline-flex items-center gap-0.5 transition-colors shrink-0 ${
              activeTool === 'laser'
                ? isNavy
                  ? 'bg-[#DCE6F5] text-[#162C54] shadow-sm'
                  : 'bg-slate-900 text-white shadow-sm'
                : isNavy
                  ? 'text-blue-100 hover:bg-white/12'
                  : 'text-slate-700 hover:bg-black/8'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <ChevronDown className="w-3 h-3 opacity-80" />
          </button>

          {openMenu === 'laser' && (
            <div
              data-testid="laser-mode-popover"
              onClick={(e) => e.stopPropagation()}
              className="fixed mt-2 w-56 rounded-2xl bg-[#272729] text-slate-100 border border-white/12 shadow-[0_20px_50px_rgba(0,0,0,0.6)] p-3 z-50 space-y-2.5"
              style={{ transform: 'translateX(-42%)' }}
            >
              <div className="text-xs font-semibold text-white">Laser Pointer</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="laser-mode-dot"
                  onClick={() => {
                    onChangeLaserMode('dot');
                    onSelectTool('laser');
                    setOpenMenu(null);
                  }}
                  className={`py-3 rounded-xl flex flex-col items-center gap-1.5 text-xs transition-colors ${
                    laserMode === 'dot'
                      ? 'bg-[#3A3A3E] text-white ring-1 ring-white/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
                  <span>Dot</span>
                </button>
                <button
                  type="button"
                  data-testid="laser-mode-line"
                  onClick={() => {
                    onChangeLaserMode('line');
                    onSelectTool('laser');
                    setOpenMenu(null);
                  }}
                  className={`py-3 rounded-xl flex flex-col items-center gap-1.5 text-xs transition-colors ${
                    laserMode === 'line'
                      ? 'bg-[#3A3A3E] text-white ring-1 ring-white/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <svg viewBox="0 0 28 12" className="w-6 h-3">
                    <path
                      d="M 2 9 Q 10 2, 16 7 T 26 4"
                      fill="none"
                      stroke="#EF4444"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span>Line</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            onSelectTool('pan');
            setOpenMenu(null);
          }}
          aria-label="Hand pan mode"
          aria-pressed={activeTool === 'pan'}
          title="Pan / Scroll"
          className={toolBtnClass(activeTool === 'pan')}
        >
          <Hand className="w-4 h-4" />
        </button>
      </div>

      {/* Right: Add Page, Export/Share, More Options */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onAddPage}
          aria-label="Add blank page"
          title="Add Page"
          className={iconBtnClass()}
        >
          <FilePlus2 className="w-4 h-4" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu((prev) => (prev === 'export' ? null : 'export'))}
            aria-label="Export document"
            title="Share / Export"
            className={iconBtnClass()}
          >
            <Upload className="w-4 h-4" />
          </button>

          {openMenu === 'export' && (
            <div className="absolute right-0 mt-1.5 w-48 bg-[#252527] text-slate-100 border border-white/12 rounded-xl shadow-2xl py-1.5 z-50">
              <button
                type="button"
                onClick={() => {
                  onExportPdf();
                  setOpenMenu(null);
                }}
                className="w-full text-left px-3.5 py-2 text-xs hover:bg-white/10 font-medium"
              >
                Export Annotated PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportPng();
                  setOpenMenu(null);
                }}
                className="w-full text-left px-3.5 py-2 text-xs hover:bg-white/10"
              >
                Download Current Page (PNG)
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setOpenMenu(null);
            onToggleMoreMenu();
          }}
          aria-label="Page options and settings"
          aria-expanded={moreMenuOpen}
          title="More Options"
          className={toolBtnClass(moreMenuOpen)}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});
