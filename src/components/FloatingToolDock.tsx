import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Eraser,
  Eye,
  EyeOff,
  Feather,
  GripHorizontal,
  GripVertical,
  Highlighter,
  Minus,
  PaintBucket,
  Pen,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  EraserMode,
  HandwritingFontId,
  NeatWritingMode,
  ShapeKind,
  ToolType,
} from '../types/notes';
import { HANDWRITING_FONTS, getHandwritingFontOption } from '../utils/handwritingFonts';
import { STICKY_NOTE_COLORS } from '../utils/stickyNotes';
import { STUDY_TAPE_COLORS } from '../utils/studyTape';
import {
  MAX_THICKNESS,
  MIN_THICKNESS,
  formatThickness,
  stepThicknessLevel,
  thicknessToLevel,
} from '../utils/thicknessMeter';
import {
  clampDockCoordinates,
  getDockedCoordinates,
  resolveDockPlacement,
  type DockBounds,
  type DockEdge,
  type ToolDockPosition,
} from '../utils/toolDock';
import { ShapeGlyph, ShapePickerGrid } from './ShapePickerGrid';

interface FloatingToolDockProps {
  workspaceRef: React.RefObject<HTMLDivElement | null>;
  sidebarOpen: boolean;
  position: ToolDockPosition;
  activeTool: ToolType;
  activeShapeKind: ShapeKind;
  shapeFilled: boolean;
  holdToShape: boolean;
  eraserMode: EraserMode;
  eraserAutoDeselect: boolean;
  activeStickyColor: string;
  activeTapeColor: string;
  neatWritingMode: NeatWritingMode;
  handwritingFont: HandwritingFontId;
  isConvertingHandwriting: boolean;
  penColor: string;
  strokeWidth: number;
  highlighterWidth: number;
  eraserRadius: number;
  hasContentOnPage: boolean;
  hasStudyTapesOnPage: boolean;
  onPositionChange: (next: ToolDockPosition) => void;
  onSelectTool: (tool: ToolType) => void;
  onSelectShapeKind: (kind: ShapeKind) => void;
  onToggleShapeFilled: () => void;
  onToggleHoldToShape: () => void;
  onChangeEraserMode: (mode: EraserMode) => void;
  onToggleEraserAutoDeselect: () => void;
  onSelectStickyColor: (color: string) => void;
  onCreateQuickStickyNote?: (color: string) => void;
  onSelectTapeColor: (color: string) => void;
  onToggleAllStudyTapes: (revealed: boolean) => void;
  onToggleWriteToFont: () => void;
  onChangeHandwritingFont: (font: HandwritingFontId) => void;
  onSelectColor: (color: string) => void;
  onSelectWidth: (width: number) => void;
  onSelectHighlighterWidth: (width: number) => void;
  onSelectEraserRadius: (radius: number) => void;
  onClearPage: () => void;
}

const PEN_WIDTH_PRESETS = [
  { label: 'Fine stroke', value: 2, visualPx: 1.5 },
  { label: 'Medium stroke', value: 3.5, visualPx: 3 },
  { label: 'Bold stroke', value: 6, visualPx: 5 },
];

const HIGHLIGHTER_WIDTH_PRESETS = [
  { label: 'Narrow highlighter', value: 12, visualPx: 2.5 },
  { label: 'Medium highlighter', value: 18, visualPx: 4 },
  { label: 'Wide highlighter', value: 26, visualPx: 6 },
];

const ERASER_SIZE_PRESETS = [
  { label: 'Small eraser', value: 8, dotPx: 9 },
  { label: 'Medium eraser', value: 16, dotPx: 14 },
  { label: 'Large eraser', value: 28, dotPx: 20 },
];

const QUICK_SHAPES: Array<{ kind: ShapeKind; label: string }> = [
  { kind: 'rectangle', label: 'Rectangle' },
  { kind: 'ellipse', label: 'Circle' },
  { kind: 'triangle', label: 'Triangle' },
  { kind: 'diamond', label: 'Diamond' },
  { kind: 'rounded-rect', label: 'Rounded Rectangle' },
];

const DOCK_COLORS = [
  { name: 'Ink Black', value: '#1E293B' },
  { name: 'Royal Blue', value: '#2563EB' },
  { name: 'Crimson Red', value: '#EF4444' },
  { name: 'Paper White', value: '#FFFFFF' },
];

const VERT_SIZE = { width: 52, height: 396 };
const HORIZ_SIZE = { width: 416, height: 52 };

export const FloatingToolDock: React.FC<FloatingToolDockProps> = React.memo(({
  workspaceRef,
  sidebarOpen,
  position,
  activeTool,
  activeShapeKind,
  shapeFilled,
  holdToShape,
  eraserMode,
  eraserAutoDeselect,
  activeStickyColor,
  activeTapeColor,
  neatWritingMode,
  handwritingFont,
  isConvertingHandwriting,
  penColor,
  strokeWidth,
  highlighterWidth,
  eraserRadius,
  hasContentOnPage,
  hasStudyTapesOnPage,
  onPositionChange,
  onSelectTool,
  onSelectShapeKind,
  onToggleShapeFilled,
  onToggleHoldToShape,
  onChangeEraserMode,
  onToggleEraserAutoDeselect,
  onSelectStickyColor,
  onCreateQuickStickyNote,
  onSelectTapeColor,
  onToggleAllStudyTapes,
  onToggleWriteToFont,
  onChangeHandwritingFont,
  onSelectColor,
  onSelectWidth,
  onSelectHighlighterWidth,
  onSelectEraserRadius,
  onClearPage,
}) => {
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [draggingCoords, setDraggingCoords] = useState<{ x: number; y: number } | null>(null);
  const [snapPreviewEdge, setSnapPreviewEdge] = useState<DockEdge | null>(null);
  const [popover, setPopover] = useState<'shapes' | 'eraser' | 'thickness' | 'font' | null>(null);
  const [, setMeasureTick] = useState(0);
  const [bounds, setBounds] = useState<DockBounds>({
    width: 1200,
    height: 760,
    leftInset: sidebarOpen ? 208 : 0,
    topInset: 0,
  });

  const dragMetaRef = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const pendingDragPointRef = useRef<{ clientX: number; clientY: number } | null>(null);

  useEffect(() => {
    const updateBounds = () => {
      const el = workspaceRef.current;
      if (!el) return;
      setBounds({
        width: el.clientWidth,
        height: el.clientHeight,
        leftInset: sidebarOpen ? 208 : 0,
        topInset: 0,
      });
    };
    updateBounds();
    const el = workspaceRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateBounds);
      return () => window.removeEventListener('resize', updateBounds);
    }
    const ro = new ResizeObserver(updateBounds);
    ro.observe(el);
    return () => ro.disconnect();
  }, [workspaceRef, sidebarOpen]);

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) cancelAnimationFrame(dragRafRef.current);
    };
  }, []);

  useEffect(() => {
    setMeasureTick((t) => t + 1);
    setPopover(null);
  }, [position.orientation, position.edge, activeTool]);

  const isHorizontal = position.orientation === 'horizontal';
  const measuredSize = dockRef.current
    ? {
        width: dockRef.current.offsetWidth || (isHorizontal ? HORIZ_SIZE.width : VERT_SIZE.width),
        height: dockRef.current.offsetHeight || (isHorizontal ? HORIZ_SIZE.height : VERT_SIZE.height),
      }
    : isHorizontal
      ? HORIZ_SIZE
      : VERT_SIZE;

  const resolvedCoords = draggingCoords ?? getDockedCoordinates(position, measuredSize, bounds);

  const handleGripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    e.stopPropagation();

    const wsRect = workspaceRef.current?.getBoundingClientRect();
    const dockRect = dockRef.current?.getBoundingClientRect();
    if (!wsRect || !dockRect) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragMetaRef.current = {
      pointerId: e.pointerId,
      offsetX: e.clientX - dockRect.left,
      offsetY: e.clientY - dockRect.top,
      lastX: resolvedCoords.x,
      lastY: resolvedCoords.y,
      moved: false,
    };
    setDraggingCoords({ x: resolvedCoords.x, y: resolvedCoords.y });
    setPopover(null);
  };

  const handleGripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragMetaRef.current) return;
    pendingDragPointRef.current = { clientX: e.clientX, clientY: e.clientY };
    if (dragRafRef.current !== null) return;

    dragRafRef.current = requestAnimationFrame(() => {
      dragRafRef.current = null;
      const meta = dragMetaRef.current;
      const pt = pendingDragPointRef.current;
      const wsRect = workspaceRef.current?.getBoundingClientRect();
      if (!meta || !pt || !wsRect) return;

      const rawX = pt.clientX - wsRect.left - meta.offsetX;
      const rawY = pt.clientY - wsRect.top - meta.offsetY;
      const clamped = clampDockCoordinates(
        rawX,
        rawY,
        measuredSize.width,
        measuredSize.height,
        bounds
      );

      if (Math.hypot(clamped.x - meta.lastX, clamped.y - meta.lastY) > 2) {
        meta.moved = true;
      }
      meta.lastX = clamped.x;
      meta.lastY = clamped.y;
      setDraggingCoords(clamped);

      const pointerWsX = pt.clientX - wsRect.left;
      const pointerWsY = pt.clientY - wsRect.top;
      const preview = resolveDockPlacement(
        pointerWsX,
        pointerWsY,
        VERT_SIZE,
        HORIZ_SIZE,
        bounds,
        position.orientation
      );
      setSnapPreviewEdge(preview.edge === 'float' ? null : preview.edge);
    });
  };

  const handleGripPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const meta = dragMetaRef.current;
    const wsRect = workspaceRef.current?.getBoundingClientRect();
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    pendingDragPointRef.current = null;
    if (!meta) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragMetaRef.current = null;

    const pointerWsX = wsRect ? e.clientX - wsRect.left : meta.lastX + measuredSize.width / 2;
    const pointerWsY = wsRect ? e.clientY - wsRect.top : meta.lastY + measuredSize.height / 2;
    const nextPos = resolveDockPlacement(
      pointerWsX,
      pointerWsY,
      VERT_SIZE,
      HORIZ_SIZE,
      bounds,
      position.orientation
    );

    setDraggingCoords(null);
    setSnapPreviewEdge(null);

    if (meta.moved) {
      onPositionChange(nextPos);
    }
  };

  const handleToggleOrientation = () => {
    const nextOrientation = isHorizontal ? 'vertical' : 'horizontal';
    const nextSize = nextOrientation === 'horizontal' ? HORIZ_SIZE : VERT_SIZE;
    const clamped = clampDockCoordinates(
      resolvedCoords.x,
      resolvedCoords.y,
      nextSize.width,
      nextSize.height,
      bounds
    );
    onPositionChange({
      edge: 'float',
      orientation: nextOrientation,
      x: clamped.x,
      y: clamped.y,
    });
  };

  const isEraser = activeTool === 'eraser';
  const isShape = activeTool === 'shape';
  const isSticky = activeTool === 'sticky-note';
  const isTape = activeTool === 'tape';
  const isHighlighter = activeTool === 'highlighter';
  const isPenLike = activeTool === 'pen' || activeTool === 'fountain';
  const isWriteToFontOn = neatWritingMode === 'font';
  const activeFontOpt = getHandwritingFontOption(handwritingFont);
  const isCustomColor = !DOCK_COLORS.some(
    (c) => c.value.toLowerCase() === penColor.toLowerCase()
  );

  const divider = (
    <div
      className={
        isHorizontal
          ? 'w-px h-5 bg-white/15 mx-0.5 shrink-0'
          : 'h-px w-5 bg-white/15 my-0.5 shrink-0'
      }
    />
  );

  const popoverStyle: React.CSSProperties =
    position.edge === 'right'
      ? {
          right: `${bounds.width - resolvedCoords.x + 10}px`,
          top: `${Math.max(12, Math.min(bounds.height - 230, resolvedCoords.y + 18))}px`,
        }
      : position.edge === 'bottom'
        ? {
            left: `${Math.max(12, Math.min(bounds.width - 230, resolvedCoords.x + 16))}px`,
            bottom: `${bounds.height - resolvedCoords.y + 10}px`,
          }
        : position.edge === 'top'
          ? {
              left: `${Math.max(12, Math.min(bounds.width - 230, resolvedCoords.x + 16))}px`,
              top: `${resolvedCoords.y + measuredSize.height + 10}px`,
            }
          : {
              left: `${Math.min(bounds.width - 240, resolvedCoords.x + measuredSize.width + 10)}px`,
              top: `${Math.max(12, Math.min(bounds.height - 230, resolvedCoords.y + 18))}px`,
            };

  const renderColorSwatches = () => (
    <>
      {DOCK_COLORS.map((swatch) => {
        const selected = penColor.toLowerCase() === swatch.value.toLowerCase();
        return (
          <button
            key={swatch.value}
            type="button"
            onClick={() => onSelectColor(swatch.value)}
            aria-label={`Dock color ${swatch.name}`}
            title={swatch.name}
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-transform shrink-0 ${
              selected ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
            }`}
          >
            <span
              className="w-5 h-5 rounded-full border border-white/25 block"
              style={{ backgroundColor: swatch.value }}
            />
          </button>
        );
      })}

      <label
        title="Custom ink color"
        aria-label="Dock custom color"
        className={`w-7 h-7 rounded-full border border-dashed border-slate-400 hover:border-white cursor-pointer inline-flex items-center justify-center shrink-0 transition-transform ${
          isCustomColor ? 'ring-2 ring-white scale-110' : ''
        }`}
        style={isCustomColor ? { backgroundColor: penColor } : undefined}
      >
        <Plus className="w-3.5 h-3.5 text-white drop-shadow" />
        <input
          type="color"
          value={penColor}
          onChange={(e) => onSelectColor(e.target.value)}
          aria-label="Dock custom color picker"
          className="opacity-0 w-0 h-0"
        />
      </label>
    </>
  );

  const curThickness = isHighlighter ? highlighterWidth : strokeWidth;
  const setCurThickness = isHighlighter ? onSelectHighlighterWidth : onSelectWidth;
  const thicknessPresets = isHighlighter ? HIGHLIGHTER_WIDTH_PRESETS : PEN_WIDTH_PRESETS;
  const lv = thicknessToLevel(curThickness);

  const renderSizeControls = () => (
    <>
      {thicknessPresets.map((preset) => {
        const isSelected = Math.abs(curThickness - preset.value) < 0.05;
        return (
          <button
            key={preset.value}
            type="button"
            onClick={() => setCurThickness(preset.value)}
            aria-label={`Dock ${preset.label}`}
            aria-pressed={isSelected}
            title={preset.label}
            className={`w-8 h-7 rounded-full inline-flex items-center justify-center transition-colors shrink-0 ${
              isSelected ? 'bg-white/20 ring-1 ring-white/40' : 'hover:bg-white/10'
            }`}
          >
            <span
              className="w-4 rounded-full bg-white block"
              style={{ height: `${preset.visualPx}px` }}
            />
          </button>
        );
      })}

      <button
        type="button"
        onClick={() => setPopover((p) => (p === 'thickness' ? null : 'thickness'))}
        aria-label="Fine stroke thickness"
        title={`Thickness: ${formatThickness(curThickness)}px (Lv ${lv}/200)`}
        className={`w-7 h-6 rounded-full inline-flex items-center justify-center text-slate-300 hover:bg-white/12 hover:text-white transition-colors shrink-0 ${
          popover === 'thickness' ? 'bg-white/20 text-white' : ''
        }`}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
    </>
  );

  return (
    <>
      {snapPreviewEdge && (
        <div
          aria-hidden="true"
          className="absolute z-20 pointer-events-none border-2 border-dashed border-cyan-400/70 bg-cyan-400/10 rounded-2xl transition-all"
          style={
            snapPreviewEdge === 'top'
              ? {
                  top: '12px',
                  left: `${Math.round((bounds.width + (bounds.leftInset ?? 0) - HORIZ_SIZE.width) / 2)}px`,
                  width: `${HORIZ_SIZE.width}px`,
                  height: `${HORIZ_SIZE.height}px`,
                }
              : snapPreviewEdge === 'bottom'
                ? {
                    bottom: '12px',
                    left: `${Math.round((bounds.width + (bounds.leftInset ?? 0) - HORIZ_SIZE.width) / 2)}px`,
                    width: `${HORIZ_SIZE.width}px`,
                    height: `${HORIZ_SIZE.height}px`,
                  }
                : snapPreviewEdge === 'left'
                  ? {
                      left: `${(bounds.leftInset ?? 0) + 14}px`,
                      top: '68px',
                      width: `${VERT_SIZE.width}px`,
                      height: '280px',
                    }
                  : {
                      right: '14px',
                      top: '68px',
                      width: `${VERT_SIZE.width}px`,
                      height: '280px',
                    }
          }
        />
      )}

      {/* Contextual Popovers anchored beside the dock */}
      {popover === 'shapes' && (
        <div
          className="absolute z-40"
          style={popoverStyle}
          onClick={(e) => e.stopPropagation()}
        >
          <ShapePickerGrid
            dark
            activeShapeKind={activeShapeKind}
            onSelectShape={(kind) => {
              onSelectShapeKind(kind);
              onSelectTool('shape');
              setPopover(null);
            }}
          />
        </div>
      )}

      {popover === 'thickness' && (
        <div
          style={popoverStyle}
          onClick={(e) => e.stopPropagation()}
          className="absolute z-40 w-44 rounded-2xl bg-[#252527] text-slate-100 border border-white/12 shadow-2xl p-3 space-y-2"
        >
          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span>Thickness</span>
            <span className="font-mono text-cyan-300 tabular-nums">{formatThickness(curThickness)}px</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCurThickness(stepThicknessLevel(curThickness, -1))}
              disabled={curThickness <= MIN_THICKNESS}
              aria-label="Dock decrease thickness"
              className="w-8 h-7 rounded-lg bg-white/10 hover:bg-white/18 disabled:opacity-35 inline-flex items-center justify-center"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono text-slate-400">Lv {lv}/200</span>
            <button
              type="button"
              onClick={() => setCurThickness(stepThicknessLevel(curThickness, 1))}
              disabled={curThickness >= MAX_THICKNESS}
              aria-label="Dock increase thickness"
              className="w-8 h-7 rounded-lg bg-white/10 hover:bg-white/18 disabled:opacity-35 inline-flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {popover === 'eraser' && (
        <div
          data-testid="eraser-mode-popover"
          style={popoverStyle}
          onClick={(e) => e.stopPropagation()}
          className="absolute z-40 w-56 rounded-2xl bg-[#252527] text-slate-100 border border-white/12 shadow-2xl p-2 space-y-1"
        >
          <button
            type="button"
            data-testid="eraser-mode-stroke"
            onClick={() => {
              onChangeEraserMode('stroke');
              setPopover(null);
            }}
            className={`w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between ${
              eraserMode === 'stroke' ? 'bg-[#343438] text-white' : 'text-slate-300 hover:bg-white/8'
            }`}
          >
            <span>Erase Entire Stroke</span>
            {eraserMode === 'stroke' && <span className="text-blue-400">✓</span>}
          </button>
          <button
            type="button"
            data-testid="eraser-mode-precision"
            onClick={() => {
              onChangeEraserMode('precision');
              setPopover(null);
            }}
            className={`w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center justify-between ${
              eraserMode === 'precision' ? 'bg-[#343438] text-white' : 'text-slate-300 hover:bg-white/8'
            }`}
          >
            <span>Precision Eraser</span>
            {eraserMode === 'precision' && <span className="text-blue-400">✓</span>}
          </button>
          <div className="my-1 border-t border-white/10" />
          <button
            type="button"
            role="switch"
            aria-checked={eraserAutoDeselect}
            onClick={onToggleEraserAutoDeselect}
            className="w-full px-3 py-2 rounded-xl text-left text-xs flex items-center justify-between text-slate-200 hover:bg-white/8"
          >
            <span>Auto-deselect Eraser</span>
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 flex items-center transition-colors ${
                eraserAutoDeselect ? 'bg-[#0A84FF] justify-end' : 'bg-white/20 justify-start'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white block" />
            </span>
          </button>
        </div>
      )}

      {popover === 'font' && (
        <div
          data-testid="dock-font-popover"
          style={popoverStyle}
          onClick={(e) => e.stopPropagation()}
          className="absolute z-40 w-60 rounded-2xl bg-[#1A1D24] text-slate-100 border border-white/12 shadow-2xl p-2.5 space-y-1.5"
        >
          <div className="px-1.5 pt-0.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Font for New Handwriting
          </div>
          {HANDWRITING_FONTS.map((font) => (
            <button
              key={font.id}
              type="button"
              onClick={() => {
                onChangeHandwritingFont(font.id);
                setPopover(null);
              }}
              className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between transition-colors ${
                handwritingFont === font.id
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white/[0.04] text-slate-200 hover:bg-white/[0.1]'
              }`}
            >
              <span className="text-[11px] font-medium">{font.label}</span>
              <span className="text-sm opacity-90" style={{ fontFamily: font.cssFamily }}>
                Aa Bb
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Movable Matte Contextual Tool Dock */}
      <div
        ref={dockRef}
        data-testid="floating-tool-dock"
        data-dock-edge={position.edge}
        data-dock-orientation={position.orientation}
        style={{
          left: 0,
          top: 0,
          transform: `translate3d(${Math.round(resolvedCoords.x)}px, ${Math.round(resolvedCoords.y)}px, 0)`,
        }}
        className={`absolute z-30 flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#171A21]/95 backdrop-blur-md text-white border border-white/[0.1] shadow-[0_12px_32px_rgba(0,0,0,0.44)] select-none will-change-transform ${
          isHorizontal
            ? 'flex-row max-w-[calc(100%-28px)] overflow-x-auto no-scrollbar'
            : 'flex-col max-h-[calc(100%-28px)] overflow-y-auto no-scrollbar'
        } ${draggingCoords ? 'ring-2 ring-blue-400/60' : 'transition-transform duration-150 ease-out'}`}
      >
        {/* Drag Grip */}
        <div
          role="button"
          tabIndex={0}
          data-testid="floating-dock-grip"
          aria-label="Drag writing toolbar"
          title="Drag to move · Double-click to rotate"
          onPointerDown={handleGripPointerDown}
          onPointerMove={handleGripPointerMove}
          onPointerUp={handleGripPointerUp}
          onPointerCancel={handleGripPointerUp}
          onDoubleClick={handleToggleOrientation}
          className={`flex items-center justify-center rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-grab active:cursor-grabbing touch-none shrink-0 ${
            isHorizontal ? 'w-6 h-8' : 'w-8 h-5'
          }`}
        >
          {isHorizontal ? <GripVertical className="w-3.5 h-3.5" /> : <GripHorizontal className="w-3.5 h-3.5" />}
        </div>

        {/* ERASER CONTEXT DOCK */}
        {isEraser && (
          <>
            <button
              type="button"
              onClick={() => setPopover((p) => (p === 'eraser' ? null : 'eraser'))}
              aria-label="Eraser mode options"
              title={eraserMode === 'precision' ? 'Precision Eraser' : 'Stroke Eraser'}
              className={`w-8 h-8 rounded-full flex flex-col items-center justify-center transition-colors shrink-0 ${
                popover === 'eraser' ? 'bg-white/20 text-white' : 'bg-white/10 text-slate-200 hover:bg-white/18'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <ChevronDown className="w-2.5 h-2.5 -mt-0.5 opacity-80" />
            </button>

            {divider}

            {ERASER_SIZE_PRESETS.map((preset) => {
              const active = eraserRadius === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => onSelectEraserRadius(preset.value)}
                  aria-label={preset.label}
                  aria-pressed={active}
                  title={`${preset.label} (${preset.value}px)`}
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-all shrink-0 ${
                    active ? 'bg-white/18 ring-2 ring-[#0A84FF]' : 'hover:bg-white/10'
                  }`}
                >
                  <span
                    className="rounded-full bg-slate-200 border border-slate-400 block"
                    style={{ width: `${preset.dotPx}px`, height: `${preset.dotPx}px` }}
                  />
                </button>
              );
            })}

            {divider}

            <button
              type="button"
              disabled={!hasContentOnPage}
              onClick={onClearPage}
              aria-label="Clear ink on current page"
              title="Clear Page"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-red-300 hover:bg-red-500/20 disabled:opacity-30 transition-colors shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </>
        )}

        {/* PEN / FOUNTAIN / HIGHLIGHTER CONTEXT DOCK */}
        {(isPenLike || isHighlighter) && (
          <>
            <button
              type="button"
              onClick={() => onSelectTool('pen')}
              aria-label="Ballpoint pen"
              aria-pressed={activeTool === 'pen'}
              title="Pen"
              className={`w-8 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                activeTool === 'pen' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Pen className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTool('fountain')}
              aria-label="Fountain pen"
              aria-pressed={activeTool === 'fountain'}
              title="Fountain Pen"
              className={`w-8 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                activeTool === 'fountain' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Feather className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTool('highlighter')}
              aria-label="Highlighter"
              aria-pressed={activeTool === 'highlighter'}
              title="Highlighter"
              className={`w-8 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                activeTool === 'highlighter' ? 'bg-white/20 text-amber-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Highlighter className="w-3.5 h-3.5" />
            </button>

            {divider}
            {renderSizeControls()}
            {divider}
            {renderColorSwatches()}

            {isPenLike && (
              <>
                {divider}
                <button
                  type="button"
                  data-testid="dock-write-to-font-btn"
                  onClick={onToggleWriteToFont}
                  aria-label="Write to beautiful font mode (converts only new handwriting)"
                  aria-pressed={isWriteToFontOn}
                  title={
                    isWriteToFontOn
                      ? `Write → Font ON (${activeFontOpt.label}): New writing converts automatically`
                      : 'Write → Beautiful Font: Click to convert new handwriting as you write'
                  }
                  className={`w-8 h-7 rounded-lg text-[11px] font-bold inline-flex items-center justify-center shrink-0 transition-colors ${
                    isWriteToFontOn
                      ? 'bg-[#2563EB] text-white ring-1 ring-blue-300/40'
                      : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.14] hover:text-white'
                  } ${isConvertingHandwriting ? 'animate-pulse' : ''}`}
                >
                  Aa
                </button>
                <button
                  type="button"
                  data-testid="dock-font-picker-btn"
                  onClick={() => setPopover((p) => (p === 'font' ? null : 'font'))}
                  aria-label="Choose handwriting font style"
                  title={`Font style: ${activeFontOpt.label}`}
                  className={`w-7 h-5 rounded-md inline-flex items-center justify-center text-slate-400 hover:bg-white/10 hover:text-white shrink-0 ${
                    popover === 'font' ? 'bg-white/15 text-white' : ''
                  }`}
                >
                  <ChevronDown className="w-3 h-3" />
                </button>
              </>
            )}
          </>
        )}

        {/* SHAPES CONTEXT DOCK (Fill, Hold-to-Shape, Quick Shapes + More Grid, Size & Color) */}
        {isShape && (
          <>
            <button
              type="button"
              onClick={onToggleShapeFilled}
              aria-label="Fill shapes"
              aria-pressed={shapeFilled}
              title={shapeFilled ? 'Filled Shapes: On' : 'Filled Shapes: Off'}
              className={`w-8 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                shapeFilled ? 'bg-[#0A84FF] text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <PaintBucket className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleHoldToShape}
              aria-label="Hold pen to snap shapes"
              aria-pressed={holdToShape}
              title={holdToShape ? 'Hold-to-Shape: On' : 'Hold-to-Shape: Off'}
              className={`w-8 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                holdToShape ? 'bg-white/20 text-cyan-300' : 'text-slate-400 hover:bg-white/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>

            {divider}

            {QUICK_SHAPES.map((item) => {
              const active = activeShapeKind === item.kind;
              return (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => onSelectShapeKind(item.kind)}
                  aria-label={item.label}
                  aria-pressed={active}
                  title={item.label}
                  className={`w-8 h-7 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                    active ? 'bg-white/20 text-white ring-1 ring-white/30' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <ShapeGlyph kind={item.kind} className="w-3.5 h-3.5" />
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setPopover((p) => (p === 'shapes' ? null : 'shapes'))}
              aria-label="More shapes"
              aria-expanded={popover === 'shapes'}
              title="All 16 shapes"
              className="w-8 h-6 rounded-full inline-flex items-center justify-center text-slate-300 hover:bg-white/12 hover:text-white shrink-0"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {divider}
            {renderSizeControls()}
            {divider}
            {renderColorSwatches()}
          </>
        )}

        {/* STICKY NOTES CONTEXT DOCK (9 pastel rounded swatches matching reference) */}
        {isSticky && (
          <>
            {STICKY_NOTE_COLORS.map((swatch) => {
              const selected = activeStickyColor.toLowerCase() === swatch.bg.toLowerCase();
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => onSelectStickyColor(swatch.bg)}
                  aria-label={`Sticky color ${swatch.label}`}
                  title={swatch.label}
                  className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-transform shrink-0 ${
                    selected ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-[5px] border border-black/15 block"
                    style={{ backgroundColor: swatch.bg }}
                  />
                </button>
              );
            })}

            {onCreateQuickStickyNote && (
              <>
                {divider}
                <button
                  type="button"
                  onClick={() => onCreateQuickStickyNote(activeStickyColor)}
                  aria-label="Add sticky note to page"
                  title="Drop sticky note on page"
                  className="w-7 h-7 rounded-full bg-white/12 hover:bg-white/22 text-white inline-flex items-center justify-center shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </>
        )}

        {/* STUDY TAPE ACTIVE RECALL DOCK */}
        {isTape && (
          <>
            {STUDY_TAPE_COLORS.map((swatch) => {
              const selected = activeTapeColor.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => onSelectTapeColor(swatch.hex)}
                  aria-label={`Study tape color ${swatch.label}`}
                  title={swatch.label}
                  className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-transform shrink-0 ${
                    selected ? 'ring-2 ring-white scale-105' : 'hover:scale-105'
                  }`}
                >
                  <span
                    className="w-5 h-3.5 rounded-sm border border-white/25 block"
                    style={{ backgroundColor: swatch.hex }}
                  />
                </button>
              );
            })}

            {divider}

            <button
              type="button"
              disabled={!hasStudyTapesOnPage}
              onClick={() => onToggleAllStudyTapes(true)}
              aria-label="Reveal all study tapes on page"
              title="Peek All Study Tapes"
              className="w-8 h-7 rounded-lg inline-flex items-center justify-center text-slate-200 hover:bg-white/12 disabled:opacity-35 shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              disabled={!hasStudyTapesOnPage}
              onClick={() => onToggleAllStudyTapes(false)}
              aria-label="Cover all study tapes on page"
              title="Cover All Study Tapes"
              className="w-8 h-7 rounded-lg inline-flex items-center justify-center text-slate-200 hover:bg-white/12 disabled:opacity-35 shrink-0"
            >
              <EyeOff className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {/* OTHER TOOLS (Text / Pan / Lasso / Laser / Sticker): compact color swatches */}
        {!isEraser && !isPenLike && !isHighlighter && !isShape && !isSticky && !isTape && renderColorSwatches()}
      </div>
    </>
  );
});
