import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Check,
  ChevronDown,
  Copy,
  Italic,
  List,
  Minus,
  MoreHorizontal,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  EraserMode,
  HandwritingFontId,
  ImageItem,
  InkStroke,
  LaserMode,
  NeatWritingMode,
  PageData,
  SelectionState,
  ShapeItem,
  ShapeKind,
  StickerItem,
  StickyNoteItem,
  StudyTapeItem,
  StrokePoint,
  TextItem,
  ToolType,
} from '../types/notes';
import {
  drawCoverPageBackground,
  drawPaperBackground,
  drawShape,
  drawStroke,
} from '../utils/exportDocument';
import {
  DEFAULT_TEXT_SIZE,
  HANDWRITING_FONTS,
  clampTextFontSize,
  getFontCssFamily,
  getHandwritingFontOption,
} from '../utils/handwritingFonts';
import { buildInkCursorCss } from '../utils/inkCursor';
import {
  beautifyStrokePoints,
  detectHeldShape,
  normalizeSmoothingStrength,
  straightenAndBeautifyStrokes,
  type SmoothingLevel,
} from '../utils/handwritingBeautifier';
import {
  computeVelocityPressure,
  createId,
  selectByLassoPolygon,
  translatePageSelection,
} from '../utils/inkGeometry';
import { snapValueToGrid } from '../utils/pageOperations';
import { renderPdfPageToCanvas } from '../utils/pdfEngine';
import { erasePageAtPoint } from '../utils/precisionErase';
import { snapPointToRulerEdge, type RulerState } from '../utils/rulerGeometry';
import { applyScratchOutErase } from '../utils/scratchOutErase';
import { drawStickerToCanvas } from '../utils/stickers';
import {
  DEFAULT_STICKY_COLOR,
  DEFAULT_STICKY_SIZE,
  STICKY_NOTE_COLORS,
  getStickyNotePalette,
} from '../utils/stickyNotes';
import {
  DEFAULT_STUDY_TAPE_COLOR,
  getStudyTapePalette,
  hitTestStudyTape,
  normalizeStudyTapeRect,
  toggleStudyTapeReveal,
} from '../utils/studyTape';

interface NotePageCanvasProps {
  page: PageData;
  pageNumber: number;
  notebookTitle?: string;
  zoom: number;
  activeTool: ToolType;
  activeShapeKind: ShapeKind;
  shapeFilled?: boolean;
  eraserMode?: EraserMode;
  eraserAutoDeselect?: boolean;
  laserMode?: LaserMode;
  activeStickyColor?: string;
  activeTapeColor?: string;
  penColor: string;
  strokeWidth: number;
  highlighterWidth: number;
  eraserRadius: number;
  smoothingLevel: SmoothingLevel;
  holdToShape: boolean;
  scratchOutToErase: boolean;
  neatWritingMode: NeatWritingMode;
  handwritingFont: HandwritingFontId;
  alignObjects: boolean;
  rulerState?: RulerState;
  workspaceRef?: React.RefObject<HTMLDivElement | null>;
  pdfBytes: Uint8Array | null;
  selection: SelectionState | null;
  isActivePage: boolean;
  onFocusPage: (pageId: string) => void;
  onUpdatePage: (pageId: string, updater: (prev: PageData) => PageData, recordHistory?: boolean) => void;
  onSetSelection: (sel: SelectionState | null) => void;
  onConvertStrokesToFont: (
    pageId: string,
    strokeIds: string[],
    fontOverride?: HandwritingFontId
  ) => Promise<void>;
  onAutoDeselectEraser?: () => void;
}

interface LaserSample {
  x: number;
  y: number;
  t: number;
}

function normalizePoliteStylusPressure(raw: number): number {
  const clamped = Math.max(0.12, Math.min(1, raw));
  const curved = Math.pow(clamped, 0.72);
  return 0.36 + curved * 0.56;
}

const TEXT_PILL_COLORS = ['#0F172A', '#2563EB', '#DC2626', '#16A34A', '#9333EA', '#FFFFFF'];

export const NotePageCanvas: React.FC<NotePageCanvasProps> = React.memo(({
  page,
  pageNumber,
  notebookTitle = 'Untitled Notebook',
  zoom,
  activeTool,
  activeShapeKind,
  shapeFilled = false,
  eraserMode = 'stroke',
  eraserAutoDeselect = false,
  laserMode = 'line',
  activeStickyColor = DEFAULT_STICKY_COLOR,
  activeTapeColor = DEFAULT_STUDY_TAPE_COLOR,
  penColor,
  strokeWidth,
  highlighterWidth,
  eraserRadius,
  smoothingLevel,
  holdToShape,
  scratchOutToErase,
  neatWritingMode,
  handwritingFont,
  alignObjects,
  rulerState,
  workspaceRef,
  pdfBytes,
  selection,
  isActivePage,
  onFocusPage,
  onUpdatePage,
  onSetSelection,
  onConvertStrokesToFont,
  onAutoDeselectEraser,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorFollowerRef = useRef<HTMLDivElement | null>(null);

  const updateCursorFollower = useCallback((e: React.PointerEvent<HTMLCanvasElement>, visible: boolean) => {
    const follower = cursorFollowerRef.current;
    if (!follower) return;
    if (!visible) {
      if (!activeStrokeRef.current && !isErasingRef.current) {
        follower.style.opacity = '0';
      }
      return;
    }
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    follower.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    follower.style.opacity = '1';
  }, []);

  const activeStrokeRef = useRef<InkStroke | null>(null);
  const snappedHeldShapeRef = useRef<ShapeItem | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const liveDrawRafRef = useRef<number | null>(null);
  const lastSampleTimeRef = useRef<number>(0);

  const pendingNeatIdsRef = useRef<string[]>([]);
  const neatTimerRef = useRef<number | null>(null);
  const latestPageRef = useRef<PageData>(page);
  latestPageRef.current = page;

  const activeShapeRef = useRef<ShapeItem | null>(null);
  const activeTapeRef = useRef<{ x1: number; y1: number; x2: number; y2: number; color: string } | null>(null);
  const snappedToRulerRef = useRef<boolean>(false);
  const lassoPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const isErasingRef = useRef(false);
  const erasedDuringDragRef = useRef(false);
  const draggingSelectionRef = useRef<{
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  const boxGestureRef = useRef<{
    kind: 'image' | 'sticker' | 'sticky';
    itemId: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    moved: boolean;
  } | null>(null);

  const laserTrailRef = useRef<LaserSample[]>([]);
  const laserDotRef = useRef<LaserSample | null>(null);
  const laserRafRef = useRef<number | null>(null);

  const [isNearViewport, setIsNearViewport] = useState(pageNumber <= 3);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingStickyId, setEditingStickyId] = useState<string | null>(null);
  const [pillSubMenu, setPillSubMenu] = useState<'color' | 'more' | null>(null);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [lassoFontId, setLassoFontId] = useState<HandwritingFontId>(handwritingFont);

  useEffect(() => {
    setLassoFontId(handwritingFont);
  }, [handwritingFont]);

  const prevImageCountRef = useRef<number>(page.images.length);
  const prevStickerCountRef = useRef<number>((page.stickers ?? []).length);
  const prevStickyCountRef = useRef<number>((page.stickyNotes ?? []).length);

  const [pdfError, setPdfError] = useState<string | null>(null);
  const [loadedImagesVersion, setLoadedImagesVersion] = useState(0);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const [devicePixelRatio, setDevicePixelRatio] = useState<number>(() =>
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  );

  const [settledZoom, setSettledZoom] = useState<number>(zoom);
  const zoomSettleTimerRef = useRef<number | null>(null);

  const stickers = page.stickers ?? [];
  const stickyNotes = page.stickyNotes ?? [];
  const studyTapes = page.studyTapes ?? [];

  // Auto-select newly added images / stickers / sticky notes
  useEffect(() => {
    if (page.images.length > prevImageCountRef.current) {
      const newest = page.images[page.images.length - 1];
      if (newest) setSelectedImageId(newest.id);
    } else if (selectedImageId && !page.images.some((im) => im.id === selectedImageId)) {
      setSelectedImageId(null);
    }
    prevImageCountRef.current = page.images.length;
  }, [page.images, selectedImageId]);

  useEffect(() => {
    if (stickers.length > prevStickerCountRef.current) {
      const newest = stickers[stickers.length - 1];
      if (newest) setSelectedStickerId(newest.id);
    } else if (selectedStickerId && !stickers.some((st) => st.id === selectedStickerId)) {
      setSelectedStickerId(null);
    }
    prevStickerCountRef.current = stickers.length;
  }, [stickers, selectedStickerId]);

  useEffect(() => {
    if (stickyNotes.length > prevStickyCountRef.current) {
      const newest = stickyNotes[stickyNotes.length - 1];
      if (newest) {
        setEditingStickyId(newest.id);
        setPillSubMenu(null);
      }
    } else if (editingStickyId && !stickyNotes.some((sn) => sn.id === editingStickyId)) {
      setEditingStickyId(null);
    }
    prevStickyCountRef.current = stickyNotes.length;
  }, [stickyNotes, editingStickyId]);

  useEffect(() => {
    if (
      activeTool === 'pen' ||
      activeTool === 'fountain' ||
      activeTool === 'highlighter' ||
      activeTool === 'eraser' ||
      activeTool === 'shape'
    ) {
      setSelectedImageId(null);
      setSelectedStickerId(null);
      setEditingStickyId(null);
      setPillSubMenu(null);
    }
  }, [activeTool]);

  useEffect(() => {
    if (zoom === settledZoom) return;
    if (zoomSettleTimerRef.current !== null) {
      window.clearTimeout(zoomSettleTimerRef.current);
    }
    zoomSettleTimerRef.current = window.setTimeout(() => {
      zoomSettleTimerRef.current = null;
      setSettledZoom(zoom);
    }, 180);
    return () => {
      if (zoomSettleTimerRef.current !== null) {
        window.clearTimeout(zoomSettleTimerRef.current);
      }
    };
  }, [zoom, settledZoom]);

  useEffect(() => {
    const updateDpr = () => setDevicePixelRatio(window.devicePixelRatio || 1);
    window.addEventListener('resize', updateDpr);
    return () => window.removeEventListener('resize', updateDpr);
  }, []);

  const scaledW = Math.round(page.width * zoom);
  const scaledH = Math.round(page.height * zoom);
  const settledW = Math.max(1, Math.round(page.width * settledZoom));
  const settledH = Math.max(1, Math.round(page.height * settledZoom));

  const MAX_CANVAS_SIDE = 2560;
  const maxSafeDpr = MAX_CANVAS_SIDE / Math.max(1, Math.max(settledW, settledH));
  const effectiveDpr = Math.min(
    2,
    maxSafeDpr,
    Math.max(devicePixelRatio, 1.5 / Math.max(0.15, settledZoom))
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setIsNearViewport(entry.isIntersecting);
        }
      },
      { rootMargin: '900px 900px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    for (const img of page.images) {
      if (!imageCacheRef.current.has(img.dataUrl)) {
        const el = new Image();
        el.onload = () => {
          imageCacheRef.current.set(img.dataUrl, el);
          setLoadedImagesVersion((v) => v + 1);
        };
        el.src = img.dataUrl;
      }
    }
  }, [page.images]);

  // Background Canvas (Cover page, PDF page, or Paper Template)
  useEffect(() => {
    if (!isNearViewport) return;
    const canvas = bgCanvasRef.current;
    if (!canvas) return;
    let cancelled = false;

    if (page.isCover) {
      canvas.width = Math.max(1, Math.round(settledW * effectiveDpr));
      canvas.height = Math.max(1, Math.round(settledH * effectiveDpr));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(effectiveDpr * settledZoom, 0, 0, effectiveDpr * settledZoom, 0, 0);
        drawCoverPageBackground(
          ctx,
          page.width,
          page.height,
          page.coverTitle ?? notebookTitle,
          page.coverColor ?? '#B6A993',
          page.coverStyle ?? 'classic-spine'
        );
      }
    } else if (page.pdfSourceId && page.pdfPageIndex && pdfBytes) {
      setPdfError(null);
      renderPdfPageToCanvas(
        page.pdfSourceId,
        pdfBytes,
        page.pdfPageIndex,
        canvas,
        settledW,
        settledH,
        effectiveDpr
      ).catch((err) => {
        if (!cancelled) {
          console.error('PDF page render error:', err);
          setPdfError('Unable to render this PDF page.');
        }
      });
    } else {
      canvas.width = Math.max(1, Math.round(settledW * effectiveDpr));
      canvas.height = Math.max(1, Math.round(settledH * effectiveDpr));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(effectiveDpr * settledZoom, 0, 0, effectiveDpr * settledZoom, 0, 0);
        drawPaperBackground(ctx, page.width, page.height, page.paperStyle, page.paperTone);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [
    isNearViewport,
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
    settledW,
    settledH,
    settledZoom,
    effectiveDpr,
  ]);

  // Ink Canvas (Stickers, Images, Shapes, Strokes)
  useEffect(() => {
    if (!isNearViewport) return;
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(settledW * effectiveDpr));
    canvas.height = Math.max(1, Math.round(settledH * effectiveDpr));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(effectiveDpr * settledZoom, 0, 0, effectiveDpr * settledZoom, 0, 0);
    ctx.clearRect(0, 0, page.width, page.height);

    for (const st of stickers) {
      drawStickerToCanvas(ctx, st);
    }

    for (const img of page.images) {
      const el = imageCacheRef.current.get(img.dataUrl);
      if (el) {
        ctx.drawImage(el, img.x, img.y, img.width, img.height);
      }
    }

    for (const shape of page.shapes) {
      drawShape(ctx, shape);
    }

    for (const stroke of page.strokes) {
      drawStroke(ctx, stroke);
    }
  }, [
    isNearViewport,
    stickers,
    page.strokes,
    page.shapes,
    page.images,
    page.width,
    page.height,
    settledW,
    settledH,
    settledZoom,
    effectiveDpr,
    loadedImagesVersion,
  ]);

  useEffect(() => {
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    canvas.width = Math.max(1, Math.round(settledW * effectiveDpr));
    canvas.height = Math.max(1, Math.round(settledH * effectiveDpr));
  }, [settledW, settledH, effectiveDpr]);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const clearNeatTimer = useCallback(() => {
    if (neatTimerRef.current !== null) {
      window.clearTimeout(neatTimerRef.current);
      neatTimerRef.current = null;
    }
  }, []);

  // Guarantee ONLY newly drawn handwriting converts after toggling Write-to-Font ON
  useEffect(() => {
    pendingNeatIdsRef.current = [];
    clearNeatTimer();
  }, [neatWritingMode, page.id, clearNeatTimer]);

  const scheduleNeatConversion = useCallback(() => {
    clearNeatTimer();
    if (neatWritingMode === 'off' || pendingNeatIdsRef.current.length === 0) return;

    const delayMs = neatWritingMode === 'font' ? 1350 : 900;
    neatTimerRef.current = window.setTimeout(() => {
      neatTimerRef.current = null;
      const batchIds = [...pendingNeatIdsRef.current];
      pendingNeatIdsRef.current = [];
      if (batchIds.length === 0) return;

      const current = latestPageRef.current;
      const idSet = new Set(batchIds);
      const presentIds = current.strokes.filter((s) => idSet.has(s.id)).map((s) => s.id);
      if (presentIds.length === 0) return;

      if (neatWritingMode === 'ink') {
        onUpdatePage(
          current.id,
          (prev) => {
            const pSet = new Set(presentIds);
            const targetStrokes = prev.strokes.filter((s) => pSet.has(s.id));
            if (targetStrokes.length === 0) return prev;
            const neat = straightenAndBeautifyStrokes(targetStrokes);
            const byId = new Map(neat.map((s) => [s.id, s]));
            return {
              ...prev,
              strokes: prev.strokes.map((s) => byId.get(s.id) ?? s),
            };
          },
          false
        );
      } else if (neatWritingMode === 'font') {
        void onConvertStrokesToFont(current.id, presentIds);
      }
    }, delayMs);
  }, [clearNeatTimer, neatWritingMode, onUpdatePage, onConvertStrokesToFont]);

  const clearLiveCanvas = useCallback(() => {
    if (liveDrawRafRef.current !== null) {
      cancelAnimationFrame(liveDrawRafRef.current);
      liveDrawRafRef.current = null;
    }
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const drawLiveOverlayNow = useCallback(() => {
    liveDrawRafRef.current = null;
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(effectiveDpr * settledZoom, 0, 0, effectiveDpr * settledZoom, 0, 0);

    if (snappedHeldShapeRef.current) {
      drawShape(ctx, snappedHeldShapeRef.current);
    } else if (activeStrokeRef.current) {
      drawStroke(ctx, activeStrokeRef.current);
    }

    if (activeShapeRef.current) {
      drawShape(ctx, activeShapeRef.current);
    }
    if (activeTapeRef.current) {
      const preview = normalizeStudyTapeRect(
        activeTapeRef.current.x1,
        activeTapeRef.current.y1,
        activeTapeRef.current.x2,
        activeTapeRef.current.y2,
        page.width,
        page.height
      );
      if (preview) {
        const pal = getStudyTapePalette(activeTapeRef.current.color);
        ctx.save();
        ctx.fillStyle = pal.hex;
        ctx.fillRect(preview.x, preview.y, preview.width, preview.height);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(preview.x, preview.y, preview.width, preview.height);
        ctx.restore();
      }
    }
    if (lassoPointsRef.current.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.fillStyle = 'rgba(37, 99, 235, 0.08)';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(lassoPointsRef.current[0].x, lassoPointsRef.current[0].y);
      for (let i = 1; i < lassoPointsRef.current.length; i++) {
        ctx.lineTo(lassoPointsRef.current[i].x, lassoPointsRef.current[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }, [settledZoom, effectiveDpr, page.width, page.height]);

  const scheduleLiveOverlay = useCallback(() => {
    if (liveDrawRafRef.current === null) {
      liveDrawRafRef.current = requestAnimationFrame(drawLiveOverlayNow);
    }
  }, [drawLiveOverlayNow]);

  const animateLaser = useCallback(() => {
    const now = performance.now();
    laserTrailRef.current = laserTrailRef.current.filter((pt) => now - pt.t < 900);
    if (laserDotRef.current && now - laserDotRef.current.t >= 750) {
      laserDotRef.current = null;
    }

    const canvas = liveCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(effectiveDpr * settledZoom, 0, 0, effectiveDpr * settledZoom, 0, 0);

        if (laserMode === 'dot' && laserDotRef.current) {
          const dot = laserDotRef.current;
          const alpha = Math.max(0, 1 - (now - dot.t) / 750);
          ctx.save();
          const grad = ctx.createRadialGradient(dot.x, dot.y, 1, dot.x, dot.y, 18);
          grad.addColorStop(0, `rgba(239, 68, 68, ${alpha})`);
          grad.addColorStop(0.45, `rgba(239, 68, 68, ${alpha * 0.55})`);
          grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          const pts = laserTrailRef.current;
          for (let i = 1; i < pts.length; i++) {
            const age = (now - pts[i].t) / 900;
            const alpha = Math.max(0, 1 - age);
            ctx.save();
            ctx.strokeStyle = `rgba(239, 68, 68, ${alpha})`;
            ctx.lineWidth = 5 * alpha + 1.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
            ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    if (laserTrailRef.current.length > 0 || laserDotRef.current !== null) {
      laserRafRef.current = requestAnimationFrame(animateLaser);
    } else {
      laserRafRef.current = null;
    }
  }, [settledZoom, effectiveDpr, laserMode]);

  useEffect(() => {
    return () => {
      clearHoldTimer();
      clearNeatTimer();
      if (liveDrawRafRef.current !== null) cancelAnimationFrame(liveDrawRafRef.current);
      if (laserRafRef.current !== null) cancelAnimationFrame(laserRafRef.current);
    };
  }, [clearHoldTimer, clearNeatTimer]);

  const clientToLogical = (
    clientX: number,
    clientY: number,
    rect: DOMRect
  ): { x: number; y: number } => {
    const rawX = rect.width > 0 ? ((clientX - rect.left) / rect.width) * page.width : (clientX - rect.left) / zoom;
    const rawY = rect.height > 0 ? ((clientY - rect.top) / rect.height) * page.height : (clientY - rect.top) / zoom;
    return {
      x: Math.max(0, Math.min(page.width, rawX)),
      y: Math.max(0, Math.min(page.height, rawY)),
    };
  };

  const clientToLogicalMaybeRuler = (
    clientX: number,
    clientY: number,
    rect: DOMRect,
    thresholdPx: number
  ): { x: number; y: number; snapped: boolean } => {
    if (rulerState?.open && workspaceRef?.current) {
      const wsRect = workspaceRef.current.getBoundingClientRect();
      const snap = snapPointToRulerEdge(
        { x: clientX - wsRect.left, y: clientY - wsRect.top },
        rulerState,
        thresholdPx
      );
      if (snap.snapped) {
        const pt = clientToLogical(wsRect.left + snap.x, wsRect.top + snap.y, rect);
        return { x: pt.x, y: pt.y, snapped: true };
      }
    }
    const pt = clientToLogical(clientX, clientY, rect);
    return { x: pt.x, y: pt.y, snapped: false };
  };

  const eraseAtPoint = (x: number, y: number) => {
    const res = erasePageAtPoint(latestPageRef.current, x, y, eraserRadius, eraserMode);
    if (!res.changed) return;
    erasedDuringDragRef.current = true;
    onUpdatePage(page.id, (prev) => erasePageAtPoint(prev, x, y, eraserRadius, eraserMode).nextPage, false);
  };

  const armHoldToShape = useCallback(() => {
    clearHoldTimer();
    if (!holdToShape || !activeStrokeRef.current) return;
    if (activeStrokeRef.current.tool === 'highlighter') return;

    holdTimerRef.current = window.setTimeout(() => {
      const stroke = activeStrokeRef.current;
      if (!stroke) return;
      const detected = detectHeldShape(stroke.points, stroke.color, stroke.width);
      if (detected) {
        snappedHeldShapeRef.current = detected;
        drawLiveOverlayNow();
      }
    }, 420);
  }, [clearHoldTimer, holdToShape, drawLiveOverlayNow]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    onFocusPage(page.id);
    setSelectedImageId(null);
    setSelectedStickerId(null);
    setEditingStickyId(null);
    setPillSubMenu(null);

    const rect = e.currentTarget.getBoundingClientRect();
    const { x, y } = clientToLogical(e.clientX, e.clientY, rect);
    updateCursorFollower(e, true);

    if (
      activeTool === 'pan' ||
      activeTool === 'text' ||
      activeTool === 'sticky-note' ||
      activeTool === 'sticker'
    ) {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);

    if (activeTool === 'laser') {
      const now = performance.now();
      if (laserMode === 'dot') {
        laserDotRef.current = { x, y, t: now };
      } else {
        laserTrailRef.current.push({ x, y, t: now });
      }
      if (laserRafRef.current === null) {
        laserRafRef.current = requestAnimationFrame(animateLaser);
      }
      return;
    }

    if (activeTool === 'eraser') {
      onSetSelection(null);
      isErasingRef.current = true;
      erasedDuringDragRef.current = false;
      eraseAtPoint(x, y);
      return;
    }

    if (activeTool === 'lasso') {
      if (
        selection &&
        selection.pageId === page.id &&
        x >= selection.bounds.x &&
        x <= selection.bounds.x + selection.bounds.width &&
        y >= selection.bounds.y &&
        y <= selection.bounds.y + selection.bounds.height
      ) {
        const snapX = alignObjects ? snapValueToGrid(x, 12) : x;
        const snapY = alignObjects ? snapValueToGrid(y, 12) : y;
        draggingSelectionRef.current = {
          startX: snapX,
          startY: snapY,
          lastX: snapX,
          lastY: snapY,
          moved: false,
        };
        return;
      }
      onSetSelection(null);
      lassoPointsRef.current = [{ x, y }];
      scheduleLiveOverlay();
      return;
    }

    if (activeTool === 'tape') {
      onSetSelection(null);
      activeTapeRef.current = {
        x1: x,
        y1: y,
        x2: x,
        y2: y,
        color: activeTapeColor,
      };
      scheduleLiveOverlay();
      return;
    }

    if (activeTool === 'shape') {
      onSetSelection(null);
      const sx = alignObjects ? snapValueToGrid(x, 12) : x;
      const sy = alignObjects ? snapValueToGrid(y, 12) : y;
      activeShapeRef.current = {
        id: createId('shape'),
        kind: activeShapeKind,
        color: penColor,
        width: strokeWidth,
        x1: sx,
        y1: sy,
        x2: sx,
        y2: sy,
        filled: shapeFilled,
      };
      scheduleLiveOverlay();
      return;
    }

    if (activeTool === 'pen' || activeTool === 'fountain' || activeTool === 'highlighter') {
      onSetSelection(null);
      clearNeatTimer();
      snappedHeldShapeRef.current = null;
      const rulerPt = clientToLogicalMaybeRuler(e.clientX, e.clientY, rect, 22);
      snappedToRulerRef.current = rulerPt.snapped;
      const isStylus = e.pointerType === 'pen' && e.pressure > 0;
      const pressure = isStylus ? normalizePoliteStylusPressure(e.pressure) : 0.6;
      lastSampleTimeRef.current = performance.now();

      const pt: StrokePoint = { x: rulerPt.x, y: rulerPt.y, pressure };
      activeStrokeRef.current = {
        id: createId('stroke'),
        tool: activeTool,
        color: penColor,
        width: activeTool === 'highlighter' ? highlighterWidth : strokeWidth,
        opacity: activeTool === 'highlighter' ? 0.34 : 1,
        points: [pt],
      };
      scheduleLiveOverlay();
      armHoldToShape();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const { x, y } = clientToLogical(e.clientX, e.clientY, rect);
    updateCursorFollower(e, true);

    if (activeTool === 'laser') {
      if (laserMode === 'dot' || e.buttons > 0) {
        const now = performance.now();
        if (laserMode === 'dot') {
          laserDotRef.current = { x, y, t: now };
        } else {
          laserTrailRef.current.push({ x, y, t: now });
        }
        if (laserRafRef.current === null) {
          laserRafRef.current = requestAnimationFrame(animateLaser);
        }
      }
      return;
    }

    if (isErasingRef.current) {
      eraseAtPoint(x, y);
      return;
    }

    if (draggingSelectionRef.current && selection && selection.pageId === page.id) {
      const targetX = alignObjects ? snapValueToGrid(x, 12) : x;
      const targetY = alignObjects ? snapValueToGrid(y, 12) : y;
      const dx = targetX - draggingSelectionRef.current.lastX;
      const dy = targetY - draggingSelectionRef.current.lastY;
      if (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2) {
        draggingSelectionRef.current.moved = true;
        draggingSelectionRef.current.lastX = targetX;
        draggingSelectionRef.current.lastY = targetY;
        onUpdatePage(
          page.id,
          (prev) => translatePageSelection(prev, selection, dx, dy),
          false
        );
        onSetSelection({
          ...selection,
          bounds: {
            ...selection.bounds,
            x: selection.bounds.x + dx,
            y: selection.bounds.y + dy,
          },
        });
      }
      return;
    }

    if (activeTool === 'lasso' && lassoPointsRef.current.length > 0) {
      const last = lassoPointsRef.current[lassoPointsRef.current.length - 1];
      if (Math.hypot(x - last.x, y - last.y) >= 4) {
        lassoPointsRef.current.push({ x, y });
        scheduleLiveOverlay();
      }
      return;
    }

    if (activeTapeRef.current) {
      activeTapeRef.current = {
        ...activeTapeRef.current,
        x2: x,
        y2: y,
      };
      scheduleLiveOverlay();
      return;
    }

    if (activeShapeRef.current) {
      const sx2 = alignObjects ? snapValueToGrid(x, 12) : x;
      const sy2 = alignObjects ? snapValueToGrid(y, 12) : y;
      activeShapeRef.current = {
        ...activeShapeRef.current,
        x2: sx2,
        y2: sy2,
      };
      scheduleLiveOverlay();
      return;
    }

    if (activeStrokeRef.current) {
      const nativeEv = e.nativeEvent as PointerEvent;
      const coalesced =
        typeof nativeEv.getCoalescedEvents === 'function' ? nativeEv.getCoalescedEvents() : null;
      const eventsToProcess = coalesced && coalesced.length > 0 ? coalesced : [nativeEv];

      const pts = activeStrokeRef.current.points;
      let added = false;

      const smoothStrength = normalizeSmoothingStrength(smoothingLevel);
      const blend = (smoothStrength / 500) * 0.68;

      for (const sample of eventsToProcess) {
        const rulerThreshold = snappedToRulerRef.current ? 85 : 22;
        const snappedPt = clientToLogicalMaybeRuler(
          sample.clientX,
          sample.clientY,
          rect,
          rulerThreshold
        );
        if (snappedPt.snapped) {
          snappedToRulerRef.current = true;
        }
        const ptCoords = { x: snappedPt.x, y: snappedPt.y };
        const last = pts[pts.length - 1];
        const dist = Math.hypot(ptCoords.x - last.x, ptCoords.y - last.y);
        if (dist < 1.0) continue;

        snappedHeldShapeRef.current = null;
        armHoldToShape();

        const now = performance.now();
        const dt = now - lastSampleTimeRef.current;
        lastSampleTimeRef.current = now;

        const isStylus = sample.pointerType === 'pen' && sample.pressure > 0;
        const rawPressure = isStylus
          ? normalizePoliteStylusPressure(sample.pressure)
          : computeVelocityPressure(last, ptCoords, dt);

        const smoothX = snappedPt.snapped ? ptCoords.x : last.x * blend + ptCoords.x * (1 - blend);
        const smoothY = snappedPt.snapped ? ptCoords.y : last.y * blend + ptCoords.y * (1 - blend);
        const smoothP = last.pressure * 0.65 + rawPressure * 0.35;

        pts.push({ x: smoothX, y: smoothY, pressure: smoothP });
        added = true;
      }

      if (added) {
        scheduleLiveOverlay();
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    clearHoldTimer();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const container = containerRef.current;
    if (container && cursorFollowerRef.current) {
      const rect = container.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        cursorFollowerRef.current.style.opacity = '0';
      }
    }

    if (isErasingRef.current) {
      isErasingRef.current = false;
      const didErase = erasedDuringDragRef.current;
      erasedDuringDragRef.current = false;
      if (didErase) {
        onUpdatePage(page.id, (prev) => ({ ...prev }), true);
        if (eraserAutoDeselect) {
          onAutoDeselectEraser?.();
        }
      }
      return;
    }

    if (draggingSelectionRef.current) {
      const moved = draggingSelectionRef.current.moved;
      draggingSelectionRef.current = null;
      if (moved) {
        onUpdatePage(page.id, (prev) => ({ ...prev }), true);
      }
      return;
    }

    if (activeTool === 'lasso' && lassoPointsRef.current.length > 2) {
      const polygon = lassoPointsRef.current;
      lassoPointsRef.current = [];
      clearLiveCanvas();

      const res = selectByLassoPolygon(page, polygon);
      if (
        res.bounds &&
        (res.strokeIds.length > 0 ||
          res.shapeIds.length > 0 ||
          res.textIds.length > 0 ||
          res.imageIds.length > 0 ||
          res.stickyNoteIds.length > 0 ||
          res.stickerIds.length > 0 ||
          res.studyTapeIds.length > 0)
      ) {
        onSetSelection({
          pageId: page.id,
          strokeIds: res.strokeIds,
          shapeIds: res.shapeIds,
          textIds: res.textIds,
          imageIds: res.imageIds,
          stickyNoteIds: res.stickyNoteIds,
          stickerIds: res.stickerIds,
          studyTapeIds: res.studyTapeIds,
          bounds: res.bounds,
        });
      }
      return;
    }
    lassoPointsRef.current = [];

    if (activeTapeRef.current) {
      const draft = activeTapeRef.current;
      activeTapeRef.current = null;
      clearLiveCanvas();
      const dragDist = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1);
      if (dragDist < 8) {
        // Tap toggles reveal/hide on an existing Study Tape mask under pointer
        const hit = [...studyTapes]
          .reverse()
          .find((t) => hitTestStudyTape(t, draft.x1, draft.y1, 4));
        if (hit) {
          onUpdatePage(
            page.id,
            (prev) => ({
              ...prev,
              studyTapes: toggleStudyTapeReveal(prev.studyTapes ?? [], hit.id),
            }),
            true
          );
        }
      } else {
        const rectTape = normalizeStudyTapeRect(
          draft.x1,
          draft.y1,
          draft.x2,
          draft.y2,
          page.width,
          page.height
        );
        if (rectTape) {
          const newTape: StudyTapeItem = {
            id: createId('tape'),
            x: rectTape.x,
            y: rectTape.y,
            width: rectTape.width,
            height: rectTape.height,
            color: draft.color,
            revealed: false,
          };
          onUpdatePage(
            page.id,
            (prev) => ({
              ...prev,
              studyTapes: [...(prev.studyTapes ?? []), newTape],
            }),
            true
          );
        }
      }
      return;
    }

    if (activeShapeRef.current) {
      const shape = activeShapeRef.current;
      activeShapeRef.current = null;
      clearLiveCanvas();
      if (Math.hypot(shape.x2 - shape.x1, shape.y2 - shape.y1) > 4) {
        onUpdatePage(
          page.id,
          (prev) => ({
            ...prev,
            shapes: [...prev.shapes, shape],
          }),
          true
        );
      }
      return;
    }

    if (snappedHeldShapeRef.current) {
      const snapped = snappedHeldShapeRef.current;
      snappedHeldShapeRef.current = null;
      activeStrokeRef.current = null;
      clearLiveCanvas();
      onUpdatePage(
        page.id,
        (prev) => ({
          ...prev,
          shapes: [...prev.shapes, snapped],
        }),
        true
      );
      return;
    }

    if (activeStrokeRef.current) {
      snappedToRulerRef.current = false;
      const rawStroke = activeStrokeRef.current;
      activeStrokeRef.current = null;
      clearLiveCanvas();

      if (
        scratchOutToErase &&
        (rawStroke.tool === 'pen' || rawStroke.tool === 'fountain')
      ) {
        const scratchRes = applyScratchOutErase(latestPageRef.current, rawStroke.points);
        if (scratchRes.triggered) {
          const survivingIds = new Set(scratchRes.nextPage.strokes.map((s) => s.id));
          pendingNeatIdsRef.current = pendingNeatIdsRef.current.filter((id) =>
            survivingIds.has(id)
          );
          if (pendingNeatIdsRef.current.length === 0) {
            clearNeatTimer();
          } else if (neatWritingMode !== 'off') {
            scheduleNeatConversion();
          }

          onUpdatePage(
            page.id,
            (prev) => {
              const res = applyScratchOutErase(prev, rawStroke.points);
              return res.triggered ? res.nextPage : prev;
            },
            true
          );
          return;
        }
      }

      const finalStroke: InkStroke = {
        ...rawStroke,
        points: beautifyStrokePoints(rawStroke.points, smoothingLevel),
      };

      onUpdatePage(
        page.id,
        (prev) => ({
          ...prev,
          strokes: [...prev.strokes, finalStroke],
        }),
        true
      );

      if (finalStroke.tool !== 'highlighter' && neatWritingMode !== 'off') {
        pendingNeatIdsRef.current.push(finalStroke.id);
        scheduleNeatConversion();
      }
    }
  };

  const handleBeautifySelection = () => {
    if (!selection || selection.pageId !== page.id || selection.strokeIds.length === 0) return;
    const strokeSet = new Set(selection.strokeIds);
    onUpdatePage(
      page.id,
      (prev) => {
        const selectedStrokes = prev.strokes.filter((s) => strokeSet.has(s.id));
        const beautified = straightenAndBeautifyStrokes(selectedStrokes);
        const byId = new Map(beautified.map((s) => [s.id, s]));
        return {
          ...prev,
          strokes: prev.strokes.map((s) => byId.get(s.id) ?? s),
        };
      },
      true
    );
  };

  const handleConvertSelectionToFont = (fontOverride?: HandwritingFontId) => {
    if (!selection || selection.pageId !== page.id || selection.strokeIds.length === 0) return;
    const ids = [...selection.strokeIds];
    onSetSelection(null);
    void onConvertStrokesToFont(page.id, ids, fontOverride ?? lassoFontId);
  };

  const handleDeleteSelection = () => {
    if (!selection || selection.pageId !== page.id) return;
    const strokeSet = new Set(selection.strokeIds);
    const shapeSet = new Set(selection.shapeIds);
    const textSet = new Set(selection.textIds);
    const imageSet = new Set(selection.imageIds);
    const stickySet = new Set(selection.stickyNoteIds ?? []);
    const stickerSet = new Set(selection.stickerIds ?? []);
    const tapeSet = new Set(selection.studyTapeIds ?? []);

    onUpdatePage(
      page.id,
      (prev) => ({
        ...prev,
        strokes: prev.strokes.filter((s) => !strokeSet.has(s.id)),
        shapes: prev.shapes.filter((sh) => !shapeSet.has(sh.id)),
        texts: prev.texts.filter((t) => !textSet.has(t.id)),
        images: prev.images.filter((im) => !imageSet.has(im.id)),
        stickyNotes: (prev.stickyNotes ?? []).filter((sn) => !stickySet.has(sn.id)),
        stickers: (prev.stickers ?? []).filter((st) => !stickerSet.has(st.id)),
        studyTapes: (prev.studyTapes ?? []).filter((tp) => !tapeSet.has(tp.id)),
      }),
      true
    );
    onSetSelection(null);
  };

  const handleDuplicateSelection = () => {
    if (!selection || selection.pageId !== page.id) return;
    const strokeSet = new Set(selection.strokeIds);
    const shapeSet = new Set(selection.shapeIds);
    const textSet = new Set(selection.textIds);
    const imageSet = new Set(selection.imageIds);
    const stickySet = new Set(selection.stickyNoteIds ?? []);
    const stickerSet = new Set(selection.stickerIds ?? []);
    const tapeSet = new Set(selection.studyTapeIds ?? []);
    const offset = 24;

    const newStrokes: InkStroke[] = page.strokes
      .filter((s) => strokeSet.has(s.id))
      .map((s) => ({
        ...s,
        id: createId('stroke'),
        points: s.points.map((pt) => ({ ...pt, x: pt.x + offset, y: pt.y + offset })),
      }));
    const newShapes: ShapeItem[] = page.shapes
      .filter((sh) => shapeSet.has(sh.id))
      .map((sh) => ({
        ...sh,
        id: createId('shape'),
        x1: sh.x1 + offset,
        y1: sh.y1 + offset,
        x2: sh.x2 + offset,
        y2: sh.y2 + offset,
      }));
    const newTexts: TextItem[] = page.texts
      .filter((t) => textSet.has(t.id))
      .map((t) => ({
        ...t,
        id: createId('txt'),
        x: t.x + offset,
        y: t.y + offset,
      }));
    const newImages: ImageItem[] = page.images
      .filter((im) => imageSet.has(im.id))
      .map((im) => ({
        ...im,
        id: createId('img'),
        x: im.x + offset,
        y: im.y + offset,
      }));
    const newStickyNotes: StickyNoteItem[] = stickyNotes
      .filter((sn) => stickySet.has(sn.id))
      .map((sn) => ({
        ...sn,
        id: createId('sticky'),
        x: sn.x + offset,
        y: sn.y + offset,
      }));
    const newStickers: StickerItem[] = stickers
      .filter((st) => stickerSet.has(st.id))
      .map((st) => ({
        ...st,
        id: createId('sticker'),
        x: st.x + offset,
        y: st.y + offset,
      }));
    const newStudyTapes: StudyTapeItem[] = studyTapes
      .filter((tp) => tapeSet.has(tp.id))
      .map((tp) => ({
        ...tp,
        id: createId('tape'),
        x: tp.x + offset,
        y: tp.y + offset,
      }));

    onUpdatePage(
      page.id,
      (prev) => ({
        ...prev,
        strokes: [...prev.strokes, ...newStrokes],
        shapes: [...prev.shapes, ...newShapes],
        texts: [...prev.texts, ...newTexts],
        images: [...prev.images, ...newImages],
        stickyNotes: [...(prev.stickyNotes ?? []), ...newStickyNotes],
        stickers: [...(prev.stickers ?? []), ...newStickers],
        studyTapes: [...(prev.studyTapes ?? []), ...newStudyTapes],
      }),
      true
    );
    onSetSelection({
      pageId: page.id,
      strokeIds: newStrokes.map((s) => s.id),
      shapeIds: newShapes.map((sh) => sh.id),
      textIds: newTexts.map((t) => t.id),
      imageIds: newImages.map((im) => im.id),
      stickyNoteIds: newStickyNotes.map((sn) => sn.id),
      stickerIds: newStickers.map((st) => st.id),
      studyTapeIds: newStudyTapes.map((tp) => tp.id),
      bounds: {
        ...selection.bounds,
        x: selection.bounds.x + offset,
        y: selection.bounds.y + offset,
      },
    });
  };

  // Shared move/resize pointer handlers for images, stickers, and sticky notes
  const startBoxGesture = (
    e: React.PointerEvent<HTMLDivElement>,
    kind: 'image' | 'sticker' | 'sticky',
    item: { id: string; x: number; y: number; width: number; height: number },
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    onFocusPage(page.id);
    if (kind === 'image') setSelectedImageId(item.id);
    if (kind === 'sticker') setSelectedStickerId(item.id);
    if (kind === 'sticky') setEditingStickyId(item.id);

    e.currentTarget.setPointerCapture(e.pointerId);
    boxGestureRef.current = {
      kind,
      itemId: item.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: item.x,
      origY: item.y,
      origW: item.width,
      origH: item.height,
      moved: false,
    };
  };

  const moveBoxGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = boxGestureRef.current;
    if (!g) return;
    const dx = (e.clientX - g.startClientX) / zoom;
    const dy = (e.clientY - g.startClientY) / zoom;
    if (Math.hypot(dx, dy) > 1.5) g.moved = true;

    onUpdatePage(
      page.id,
      (prev) => {
        if (g.kind === 'image') {
          return {
            ...prev,
            images: prev.images.map((im) => {
              if (im.id !== g.itemId) return im;
              if (g.mode === 'move') {
                return {
                  ...im,
                  x: Math.max(0, Math.min(page.width - im.width, Math.round(g.origX + dx))),
                  y: Math.max(0, Math.min(page.height - im.height, Math.round(g.origY + dy))),
                };
              }
              const aspect = g.origH / Math.max(1, g.origW);
              const nextW = Math.max(48, Math.min(page.width - g.origX, Math.round(g.origW + dx)));
              return { ...im, width: nextW, height: Math.max(36, Math.round(nextW * aspect)) };
            }),
          };
        }
        if (g.kind === 'sticker') {
          return {
            ...prev,
            stickers: (prev.stickers ?? []).map((st) => {
              if (st.id !== g.itemId) return st;
              if (g.mode === 'move') {
                return {
                  ...st,
                  x: Math.max(0, Math.min(page.width - st.width, Math.round(g.origX + dx))),
                  y: Math.max(0, Math.min(page.height - st.height, Math.round(g.origY + dy))),
                };
              }
              const nextW = Math.max(44, Math.min(page.width - g.origX, Math.round(g.origW + dx)));
              const nextH = Math.max(32, Math.min(page.height - g.origY, Math.round(g.origH + dy)));
              return { ...st, width: nextW, height: nextH };
            }),
          };
        }
        return {
          ...prev,
          stickyNotes: (prev.stickyNotes ?? []).map((sn) => {
            if (sn.id !== g.itemId) return sn;
            if (g.mode === 'move') {
              return {
                ...sn,
                x: Math.max(0, Math.min(page.width - sn.width, Math.round(g.origX + dx))),
                y: Math.max(0, Math.min(page.height - sn.height, Math.round(g.origY + dy))),
              };
            }
            const nextW = Math.max(130, Math.min(page.width - g.origX, Math.round(g.origW + dx)));
            const nextH = Math.max(110, Math.min(page.height - g.origY, Math.round(g.origH + dy)));
            return { ...sn, width: nextW, height: nextH };
          }),
        };
      },
      false
    );
  };

  const endBoxGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = boxGestureRef.current;
    if (!g) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    boxGestureRef.current = null;
    if (g.moved) {
      onUpdatePage(page.id, (prev) => ({ ...prev }), true);
    }
  };

  // Shared Floating Formatting Pill (matching reference screenshot 155158)
  const renderFormattingPill = (opts: {
    kind: 'text' | 'sticky';
    color: string;
    fontSize: number;
    bold?: boolean;
    italic?: boolean;
    align?: 'left' | 'center' | 'right';
    list?: boolean;
    fontFamily?: HandwritingFontId;
    anchorLeftPx?: number;
    onChangeColor: (color: string) => void;
    onChangeSize: (size: number) => void;
    onToggleBold: () => void;
    onToggleItalic: () => void;
    onCycleAlign: () => void;
    onToggleList: () => void;
    onChangeFontFamily?: (f: HandwritingFontId) => void;
    onDuplicate: () => void;
    onDelete: () => void;
  }) => {
    const AlignIcon =
      opts.align === 'center' ? AlignCenter : opts.align === 'right' ? AlignRight : AlignLeft;
    const anchorX = opts.anchorLeftPx ?? 0;
    const pillEstW = 290;
    const clampedOffset = Math.max(-anchorX + 6, Math.min(0, settledW - anchorX - pillEstW));

    return (
      <div
        data-testid="floating-format-pill"
        onClick={(ev) => ev.stopPropagation()}
        onMouseDown={(ev) => ev.preventDefault()}
        style={{ left: `${clampedOffset}px` }}
        className="absolute -top-12 flex items-center gap-0.5 sm:gap-1 bg-[#1F2024] text-slate-100 border border-white/12 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-xl shadow-[0_12px_30px_rgba(0,0,0,0.5)] text-xs whitespace-nowrap z-40"
      >
        {/* Color swatch + v */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setPillSubMenu((p) => (p === 'color' ? null : 'color'))}
            aria-label="Change color"
            className="h-7 px-1.5 rounded-lg hover:bg-white/10 flex items-center gap-1"
          >
            <span
              className="w-4 h-4 rounded-full border border-white/30 block"
              style={{ backgroundColor: opts.color }}
            />
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {pillSubMenu === 'color' && (
            <div className="absolute left-0 top-9 p-2 rounded-xl bg-[#27272B] border border-white/12 shadow-2xl flex items-center gap-1.5 z-50">
              {(opts.kind === 'sticky'
                ? STICKY_NOTE_COLORS.map((c) => c.bg)
                : TEXT_PILL_COLORS
              ).map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => {
                    opts.onChangeColor(swatch);
                    setPillSubMenu(null);
                  }}
                  aria-label={`Color ${swatch}`}
                  className={`w-5 h-5 rounded-full border border-white/25 ${
                    opts.color.toLowerCase() === swatch.toLowerCase() ? 'ring-2 ring-blue-400 scale-110' : ''
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          )}
        </div>

        <div className="w-px h-4 bg-white/12 mx-0.5" />

        {/* Font size - / 24 / + */}
        <button
          type="button"
          onClick={() => opts.onChangeSize(clampTextFontSize(opts.fontSize - 2))}
          aria-label="Decrease font size"
          className="w-6 h-6 rounded hover:bg-white/10 inline-flex items-center justify-center text-slate-300"
        >
          <Minus className="w-3 h-3" />
        </button>
        <span className="px-1.5 py-0.5 rounded bg-white/8 font-mono text-[11px] tabular-nums">
          {opts.fontSize}
        </span>
        <button
          type="button"
          onClick={() => opts.onChangeSize(clampTextFontSize(opts.fontSize + 2))}
          aria-label="Increase font size"
          className="w-6 h-6 rounded hover:bg-white/10 inline-flex items-center justify-center text-slate-300"
        >
          <Plus className="w-3 h-3" />
        </button>

        <div className="w-px h-4 bg-white/12 mx-0.5" />

        <button
          type="button"
          onClick={opts.onToggleBold}
          aria-label="Bold"
          aria-pressed={Boolean(opts.bold)}
          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
            opts.bold ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={opts.onToggleItalic}
          aria-label="Italic"
          aria-pressed={Boolean(opts.italic)}
          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
            opts.italic ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={opts.onCycleAlign}
          aria-label="Cycle text alignment"
          className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-300 hover:bg-white/10"
        >
          <AlignIcon className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={opts.onToggleList}
          aria-label="Toggle bullet list"
          aria-pressed={Boolean(opts.list)}
          className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
            opts.list ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'
          }`}
        >
          <List className="w-3.5 h-3.5" />
        </button>

        {/* ••• Menu: Duplicate, Font Style (if text), Delete */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setPillSubMenu((p) => (p === 'more' ? null : 'more'))}
            aria-label="More formatting options"
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-slate-300 hover:bg-white/10"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          {pillSubMenu === 'more' && (
            <div className="absolute right-0 top-9 w-44 rounded-xl bg-[#27272B] border border-white/12 shadow-2xl py-1.5 z-50">
              {opts.kind === 'text' && opts.onChangeFontFamily && (
                <div className="px-2.5 pb-1.5 mb-1 border-b border-white/10">
                  <div className="text-[10px] text-slate-400 mb-1">Font Style</div>
                  <select
                    aria-label="Choose handwriting font"
                    value={opts.fontFamily ?? handwritingFont}
                    onChange={(ev) => opts.onChangeFontFamily?.(ev.target.value as HandwritingFontId)}
                    className="w-full bg-white/10 text-white rounded px-1.5 py-1 text-[11px] outline-none"
                  >
                    {HANDWRITING_FONTS.map((f) => (
                      <option key={f.id} value={f.id} className="text-slate-900">
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  opts.onDuplicate();
                  setPillSubMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left text-xs hover:bg-white/10 flex items-center gap-2"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  opts.onDelete();
                  setPillSubMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left text-xs text-red-400 hover:bg-red-500/15 flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const isFollowerTool =
    activeTool === 'pen' ||
    activeTool === 'fountain' ||
    activeTool === 'highlighter' ||
    activeTool === 'eraser' ||
    activeTool === 'shape' ||
    activeTool === 'laser';

  const cursorClass =
    activeTool === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : activeTool === 'text'
        ? 'cursor-text'
        : activeTool === 'sticky-note' || activeTool === 'tape'
          ? 'cursor-crosshair'
          : isFollowerTool
            ? 'cursor-none'
            : '';

  const customCursor = useMemo(
    () => buildInkCursorCss(activeTool, penColor, strokeWidth, highlighterWidth, settledZoom, eraserRadius),
    [activeTool, penColor, strokeWidth, highlighterWidth, settledZoom, eraserRadius]
  );

  const pageSelection = selection && selection.pageId === page.id ? selection : null;
  const isZoomScaling = Math.abs(zoom - settledZoom) > 0.001;
  const gpuScale = isZoomScaling ? zoom / settledZoom : 1;
  const canInteractWithBoxes =
    activeTool === 'pan' ||
    activeTool === 'lasso' ||
    activeTool === 'text' ||
    activeTool === 'image' ||
    activeTool === 'sticker';

  return (
    <div
      ref={containerRef}
      id={`page-container-${page.id}`}
      data-testid={`note-page-${pageNumber}`}
      data-is-cover={page.isCover ? 'true' : 'false'}
      data-stroke-count={page.strokes.length}
      data-shape-count={page.shapes.length}
      data-text-count={page.texts.length}
      data-image-count={page.images.length}
      data-sticky-count={stickyNotes.length}
      data-sticker-count={stickers.length}
      data-tape-count={studyTapes.length}
      onClick={() => {
        onFocusPage(page.id);
        setSelectedImageId(null);
        setSelectedStickerId(null);
        setEditingStickyId(null);
        setPillSubMenu(null);
      }}
      className={`relative shrink-0 bg-white shadow-[0_10px_34px_rgba(0,0,0,0.32)] overflow-hidden ${
        page.isCover ? 'rounded-r-xl rounded-l-[4px]' : ''
      } ${isActivePage ? 'ring-1 ring-black/15' : ''}`}
      style={{
        width: `${scaledW}px`,
        height: `${scaledH}px`,
        contain: 'layout style paint',
      }}
    >
      <div
        className="relative"
        style={{
          width: `${settledW}px`,
          height: `${settledH}px`,
          transform: isZoomScaling ? `scale(${gpuScale})` : undefined,
          transformOrigin: 'top left',
          willChange: isZoomScaling ? 'transform' : undefined,
        }}
      >
        {/* Layer 1: Cover, Paper background, or PDF page */}
        <canvas
          ref={bgCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none block"
        />

        {/* Layer 2: Committed stickers, images, shapes, and strokes */}
        <canvas
          ref={inkCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none block"
        />

        {/* Layer 3: Live active stroke / shape / lasso / laser pointer */}
        <canvas
          ref={liveCanvasRef}
          data-testid={`drawing-canvas-${pageNumber}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerEnter={(e) => updateCursorFollower(e, true)}
          onPointerLeave={(e) => updateCursorFollower(e, false)}
          onClick={(e) => {
            if (activeTool === 'text') {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const { x, y } = clientToLogical(e.clientX, e.clientY, rect);
              const newTextId = createId('txt');
              const newItem: TextItem = {
                id: newTextId,
                x,
                y: Math.max(8, y - 14),
                text: '',
                color: penColor,
                fontSize: DEFAULT_TEXT_SIZE,
                fontFamily: handwritingFont,
              };
              onUpdatePage(
                page.id,
                (prev) => ({
                  ...prev,
                  texts: [...prev.texts, newItem],
                }),
                true
              );
              setEditingTextId(newTextId);
              onSetSelection(null);
            } else if (activeTool === 'sticky-note') {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const { x, y } = clientToLogical(e.clientX, e.clientY, rect);
              const w = DEFAULT_STICKY_SIZE.width;
              const h = DEFAULT_STICKY_SIZE.height;
              const sx = Math.max(16, Math.min(page.width - w - 16, Math.round(x - w / 2)));
              const sy = Math.max(16, Math.min(page.height - h - 16, Math.round(y - 24)));
              const newSticky: StickyNoteItem = {
                id: createId('sticky'),
                x: sx,
                y: sy,
                width: w,
                height: h,
                color: activeStickyColor,
                text: '',
                fontSize: 20,
                align: 'left',
              };
              onUpdatePage(
                page.id,
                (prev) => ({
                  ...prev,
                  stickyNotes: [...(prev.stickyNotes ?? []), newSticky],
                }),
                true
              );
              setEditingStickyId(newSticky.id);
              onSetSelection(null);
            }
          }}
          style={!isFollowerTool && customCursor ? { cursor: customCursor } : undefined}
          className={`absolute inset-0 w-full h-full block ${cursorClass} ${
            activeTool === 'pan' ? 'pointer-events-none' : 'touch-none'
          }`}
        />

        {/* Layer 3.4: Interactive Stickers Move/Resize Boxes */}
        {stickers.map((st) => {
          const isSelected = selectedStickerId === st.id;
          if (!isSelected && !canInteractWithBoxes) return null;
          return (
            <div
              key={st.id}
              data-testid={`sticker-box-${st.id}`}
              onClick={(ev) => {
                if (activeTool === 'eraser') {
                  ev.stopPropagation();
                  onUpdatePage(
                    page.id,
                    (prev) => ({
                      ...prev,
                      stickers: (prev.stickers ?? []).filter((s) => s.id !== st.id),
                    }),
                    true
                  );
                  return;
                }
                ev.stopPropagation();
                setSelectedStickerId(st.id);
              }}
              onPointerDown={(ev) => {
                if (!isSelected) return;
                startBoxGesture(ev, 'sticker', st, 'move');
              }}
              onPointerMove={moveBoxGesture}
              onPointerUp={endBoxGesture}
              onPointerCancel={endBoxGesture}
              style={{
                left: `${st.x * settledZoom}px`,
                top: `${st.y * settledZoom}px`,
                width: `${st.width * settledZoom}px`,
                height: `${st.height * settledZoom}px`,
              }}
              className={`absolute z-14 ${
                isSelected
                  ? 'border-2 border-blue-500 rounded-sm cursor-move bg-blue-500/5'
                  : 'border border-transparent hover:border-blue-400/60 cursor-pointer'
              }`}
            >
              {isSelected && (
                <>
                  <div
                    onPointerDown={(ev) => ev.stopPropagation()}
                    className="absolute -top-9 right-0 flex items-center gap-1 bg-slate-900 text-white px-1.5 py-1 rounded-lg shadow-md"
                  >
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedStickerId(null);
                      }}
                      aria-label="Done editing sticker"
                      className="p-1 hover:bg-white/15 rounded text-emerald-300"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onUpdatePage(
                          page.id,
                          (prev) => ({
                            ...prev,
                            stickers: (prev.stickers ?? []).filter((s) => s.id !== st.id),
                          }),
                          true
                        );
                        setSelectedStickerId(null);
                      }}
                      aria-label="Delete sticker"
                      className="p-1 hover:bg-red-500/30 rounded text-red-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div
                    role="slider"
                    aria-label="Resize sticker"
                    aria-valuenow={Math.round(st.width)}
                    tabIndex={0}
                    onPointerDown={(ev) => startBoxGesture(ev, 'sticker', st, 'resize')}
                    onPointerMove={moveBoxGesture}
                    onPointerUp={endBoxGesture}
                    onPointerCancel={endBoxGesture}
                    className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow cursor-nwse-resize touch-none"
                  />
                </>
              )}
            </div>
          );
        })}

        {/* Layer 3.5: Direct Image Manipulation Overlay */}
        {page.images.map((img) => {
          const isSelected = selectedImageId === img.id;
          if (!isSelected && !canInteractWithBoxes) return null;
          return (
            <div
              key={img.id}
              data-testid={`image-box-${img.id}`}
              onClick={(ev) => {
                ev.stopPropagation();
                setSelectedImageId(img.id);
              }}
              onPointerDown={(ev) => {
                if (!isSelected) return;
                startBoxGesture(ev, 'image', img, 'move');
              }}
              onPointerMove={moveBoxGesture}
              onPointerUp={endBoxGesture}
              onPointerCancel={endBoxGesture}
              style={{
                left: `${img.x * settledZoom}px`,
                top: `${img.y * settledZoom}px`,
                width: `${img.width * settledZoom}px`,
                height: `${img.height * settledZoom}px`,
              }}
              className={`absolute z-15 ${
                isSelected
                  ? 'border-2 border-blue-500 rounded-sm cursor-move bg-blue-500/5'
                  : 'border border-transparent hover:border-blue-400/60 cursor-pointer'
              }`}
            >
              {isSelected && (
                <>
                  <div
                    onPointerDown={(ev) => ev.stopPropagation()}
                    className="absolute -top-9 right-0 flex items-center gap-1 bg-slate-900 text-white px-1.5 py-1 rounded-lg shadow-md"
                  >
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedImageId(null);
                      }}
                      aria-label="Done editing image"
                      className="p-1 hover:bg-white/15 rounded text-emerald-300 transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onUpdatePage(
                          page.id,
                          (prev) => ({
                            ...prev,
                            images: prev.images.filter((im) => im.id !== img.id),
                          }),
                          true
                        );
                        setSelectedImageId(null);
                      }}
                      aria-label="Delete image"
                      className="p-1 hover:bg-red-500/30 rounded text-red-300 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div
                    role="slider"
                    aria-label="Resize image"
                    aria-valuenow={Math.round(img.width)}
                    tabIndex={0}
                    onPointerDown={(ev) => startBoxGesture(ev, 'image', img, 'resize')}
                    onPointerMove={moveBoxGesture}
                    onPointerUp={endBoxGesture}
                    onPointerCancel={endBoxGesture}
                    className="absolute -bottom-2 -right-2 w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow cursor-nwse-resize touch-none"
                  />
                </>
              )}
            </div>
          );
        })}

        {/* Layer 3.8: Interactive Sticky Notes */}
        {stickyNotes.map((sn) => {
          const isEditing = editingStickyId === sn.id;
          const pal = getStickyNotePalette(sn.color);
          const alignClass =
            sn.align === 'center' ? 'text-center' : sn.align === 'right' ? 'text-right' : 'text-left';

          return (
            <div
              key={sn.id}
              data-testid={`sticky-note-${sn.id}`}
              onClick={(ev) => {
                if (activeTool === 'eraser') {
                  ev.stopPropagation();
                  onUpdatePage(
                    page.id,
                    (prev) => ({
                      ...prev,
                      stickyNotes: (prev.stickyNotes ?? []).filter((item) => item.id !== sn.id),
                    }),
                    true
                  );
                  return;
                }
                if (activeTool === 'sticky-note' || activeTool === 'pan' || activeTool === 'text') {
                  ev.stopPropagation();
                  setEditingStickyId(sn.id);
                }
              }}
              style={{
                left: `${sn.x * settledZoom}px`,
                top: `${sn.y * settledZoom}px`,
                width: `${sn.width * settledZoom}px`,
                height: `${sn.height * settledZoom}px`,
                backgroundColor: pal.bg,
              }}
              className={`absolute z-16 rounded-lg shadow-[0_6px_18px_rgba(0,0,0,0.16)] flex flex-col transition-shadow ${
                isEditing
                  ? 'ring-2 ring-[#3B82F6]'
                  : 'border border-black/10 hover:ring-1 hover:ring-blue-400/60'
              }`}
            >
              {/* Drag header strip */}
              <div
                onPointerDown={(ev) => startBoxGesture(ev, 'sticky', sn, 'move')}
                onPointerMove={moveBoxGesture}
                onPointerUp={endBoxGesture}
                onPointerCancel={endBoxGesture}
                title="Drag sticky note"
                className="h-4 w-full cursor-move flex items-center justify-center shrink-0 opacity-40 hover:opacity-80"
              >
                <span className="w-7 h-1 rounded-full bg-black/25 block" />
              </div>

              {isEditing &&
                renderFormattingPill({
                  kind: 'sticky',
                  color: sn.color,
                  fontSize: sn.fontSize,
                  bold: sn.bold,
                  italic: sn.italic,
                  align: sn.align,
                  list: sn.list,
                  anchorLeftPx: sn.x * settledZoom,
                  onChangeColor: (color) => {
                    const nextPal = getStickyNotePalette(color);
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).map((item) =>
                          item.id === sn.id
                            ? { ...item, color: nextPal.bg, textColor: nextPal.text }
                            : item
                        ),
                      }),
                      true
                    );
                  },
                  onChangeSize: (fontSize) =>
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).map((item) =>
                          item.id === sn.id ? { ...item, fontSize } : item
                        ),
                      }),
                      false
                    ),
                  onToggleBold: () =>
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).map((item) =>
                          item.id === sn.id ? { ...item, bold: !item.bold } : item
                        ),
                      }),
                      true
                    ),
                  onToggleItalic: () =>
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).map((item) =>
                          item.id === sn.id ? { ...item, italic: !item.italic } : item
                        ),
                      }),
                      true
                    ),
                  onCycleAlign: () => {
                    const order: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
                    const next = order[(order.indexOf(sn.align ?? 'left') + 1) % order.length];
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).map((item) =>
                          item.id === sn.id ? { ...item, align: next } : item
                        ),
                      }),
                      true
                    );
                  },
                  onToggleList: () =>
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).map((item) =>
                          item.id === sn.id ? { ...item, list: !item.list } : item
                        ),
                      }),
                      true
                    ),
                  onDuplicate: () => {
                    const copy: StickyNoteItem = {
                      ...sn,
                      id: createId('sticky'),
                      x: Math.min(page.width - sn.width, sn.x + 24),
                      y: Math.min(page.height - sn.height, sn.y + 24),
                    };
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: [...(prev.stickyNotes ?? []), copy],
                      }),
                      true
                    );
                  },
                  onDelete: () => {
                    setEditingStickyId(null);
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).filter((item) => item.id !== sn.id),
                      }),
                      true
                    );
                  },
                })}

              {isEditing ? (
                <textarea
                  autoFocus
                  value={sn.text}
                  placeholder="Write sticky note..."
                  aria-label="Edit sticky note"
                  onClick={(ev) => ev.stopPropagation()}
                  onChange={(ev) => {
                    const nextText = ev.target.value;
                    onUpdatePage(
                      page.id,
                      (prev) => ({
                        ...prev,
                        stickyNotes: (prev.stickyNotes ?? []).map((item) =>
                          item.id === sn.id ? { ...item, text: nextText } : item
                        ),
                      }),
                      false
                    );
                  }}
                  style={{
                    color: sn.textColor || pal.text,
                    fontSize: `${sn.fontSize * settledZoom}px`,
                    fontWeight: sn.bold ? 700 : 400,
                    fontStyle: sn.italic ? 'italic' : 'normal',
                    lineHeight: 1.35,
                  }}
                  className={`flex-1 w-full px-3 pb-3 bg-transparent outline-none resize-none ${alignClass}`}
                />
              ) : (
                <div
                  style={{
                    color: sn.textColor || pal.text,
                    fontSize: `${sn.fontSize * settledZoom}px`,
                    fontWeight: sn.bold ? 700 : 400,
                    fontStyle: sn.italic ? 'italic' : 'normal',
                    lineHeight: 1.35,
                  }}
                  className={`flex-1 w-full px-3 pb-3 whitespace-pre-wrap overflow-hidden select-none ${alignClass}`}
                >
                  {sn.list && sn.text
                    ? sn.text
                        .split('\n')
                        .map((l) => (l.trim() ? `• ${l}` : l))
                        .join('\n')
                    : sn.text || 'Tap to type...'}
                </div>
              )}

              {isEditing && (
                <div
                  role="slider"
                  aria-label="Resize sticky note"
                  aria-valuenow={Math.round(sn.width)}
                  tabIndex={0}
                  onPointerDown={(ev) => startBoxGesture(ev, 'sticky', sn, 'resize')}
                  onPointerMove={moveBoxGesture}
                  onPointerUp={endBoxGesture}
                  onPointerCancel={endBoxGesture}
                  className="absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#0A84FF] border-2 border-white shadow cursor-nwse-resize touch-none"
                />
              )}
            </div>
          );
        })}

        {/* Layer 4: Editable Text Annotations */}
        {page.texts.map((item) => {
          const isEditing = editingTextId === item.id;
          const activeFontId = item.fontFamily ?? handwritingFont;
          const cssFont = getFontCssFamily(activeFontId);
          const alignClass =
            item.align === 'center' ? 'text-center' : item.align === 'right' ? 'text-right' : 'text-left';

          return (
            <div
              key={item.id}
              data-testid={`text-item-${item.id}`}
              style={{
                left: `${item.x * settledZoom}px`,
                top: `${item.y * settledZoom}px`,
                color: item.color,
                fontSize: `${item.fontSize * settledZoom}px`,
                fontFamily: cssFont,
                fontWeight: item.bold ? 700 : 400,
                fontStyle: item.italic ? 'italic' : 'normal',
                lineHeight: 1.35,
              }}
              className="absolute z-18"
              onDoubleClick={(ev) => {
                ev.stopPropagation();
                setEditingTextId(item.id);
              }}
            >
              {isEditing ? (
                <div
                  className="relative"
                  onBlur={(ev) => {
                    const nextTarget = ev.relatedTarget as Node | null;
                    if (nextTarget && ev.currentTarget.contains(nextTarget)) {
                      return;
                    }
                    setEditingTextId(null);
                    setPillSubMenu(null);
                    if (!item.text.trim()) {
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.filter((t) => t.id !== item.id),
                        }),
                        false
                      );
                    } else {
                      onUpdatePage(page.id, (prev) => ({ ...prev }), true);
                    }
                  }}
                >
                  {renderFormattingPill({
                    kind: 'text',
                    color: item.color,
                    fontSize: item.fontSize,
                    bold: item.bold,
                    italic: item.italic,
                    align: item.align,
                    list: item.list,
                    fontFamily: activeFontId,
                    onChangeColor: (color) =>
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) => (t.id === item.id ? { ...t, color } : t)),
                        }),
                        false
                      ),
                    onChangeSize: (fontSize) =>
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) => (t.id === item.id ? { ...t, fontSize } : t)),
                        }),
                        false
                      ),
                    onToggleBold: () =>
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) =>
                            t.id === item.id ? { ...t, bold: !t.bold } : t
                          ),
                        }),
                        false
                      ),
                    onToggleItalic: () =>
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) =>
                            t.id === item.id ? { ...t, italic: !t.italic } : t
                          ),
                        }),
                        false
                      ),
                    onCycleAlign: () => {
                      const order: Array<'left' | 'center' | 'right'> = ['left', 'center', 'right'];
                      const next = order[(order.indexOf(item.align ?? 'left') + 1) % order.length];
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) => (t.id === item.id ? { ...t, align: next } : t)),
                        }),
                        false
                      );
                    },
                    onToggleList: () =>
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) =>
                            t.id === item.id ? { ...t, list: !t.list } : t
                          ),
                        }),
                        false
                      ),
                    onChangeFontFamily: (fontFamily) =>
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) =>
                            t.id === item.id ? { ...t, fontFamily } : t
                          ),
                        }),
                        false
                      ),
                    onDuplicate: () => {
                      const copy: TextItem = {
                        ...item,
                        id: createId('txt'),
                        x: item.x + 24,
                        y: item.y + 24,
                      };
                      onUpdatePage(
                        page.id,
                        (prev) => ({ ...prev, texts: [...prev.texts, copy] }),
                        true
                      );
                    },
                    onDelete: () => {
                      setEditingTextId(null);
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.filter((t) => t.id !== item.id),
                        }),
                        true
                      );
                    },
                  })}

                  <textarea
                    autoFocus
                    value={item.text}
                    aria-label="Edit text note"
                    placeholder="Type note..."
                    rows={Math.max(1, item.text.split('\n').length)}
                    onChange={(ev) => {
                      const nextText = ev.target.value;
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.map((t) =>
                            t.id === item.id ? { ...t, text: nextText } : t
                          ),
                        }),
                        false
                      );
                    }}
                    className={`min-w-[180px] bg-white/90 text-slate-900 border border-blue-500 rounded px-2 py-0.5 outline-none resize shadow-sm ${alignClass}`}
                    style={{
                      color: item.color,
                      fontSize: `${item.fontSize * settledZoom}px`,
                      fontFamily: cssFont,
                      fontWeight: item.bold ? 700 : 400,
                      fontStyle: item.italic ? 'italic' : 'normal',
                      lineHeight: 1.35,
                    }}
                  />
                </div>
              ) : (
                <div
                  onClick={(ev) => {
                    if (activeTool === 'text' || activeTool === 'pan') {
                      ev.stopPropagation();
                      setEditingTextId(item.id);
                    } else if (activeTool === 'eraser') {
                      ev.stopPropagation();
                      onUpdatePage(
                        page.id,
                        (prev) => ({
                          ...prev,
                          texts: prev.texts.filter((t) => t.id !== item.id),
                        }),
                        true
                      );
                    }
                  }}
                  className={`whitespace-pre-wrap px-1 py-0.5 rounded hover:bg-blue-500/10 select-none cursor-pointer ${alignClass}`}
                >
                  {item.list && item.text
                    ? item.text
                        .split('\n')
                        .map((l) => (l.trim() ? `• ${l}` : l))
                        .join('\n')
                    : item.text}
                </div>
              )}
            </div>
          );
        })}

        {/* Layer 4.5: Active Recall Study Tape Masks (covers ink + converted text until tapped) */}
        {studyTapes.map((tape) => {
          const pal = getStudyTapePalette(tape.color);
          const isTappable = activeTool === 'pan';
          return (
            <div
              key={tape.id}
              data-testid={`study-tape-${tape.id}`}
              data-revealed={tape.revealed ? 'true' : 'false'}
              role={isTappable ? 'button' : undefined}
              tabIndex={isTappable ? 0 : undefined}
              aria-label={tape.revealed ? 'Cover study tape mask' : 'Peek study tape mask'}
              onPointerDown={(ev) => {
                if (isTappable) ev.stopPropagation();
              }}
              onClick={(ev) => {
                if (!isTappable) return;
                ev.stopPropagation();
                onUpdatePage(
                  page.id,
                  (prev) => ({
                    ...prev,
                    studyTapes: toggleStudyTapeReveal(prev.studyTapes ?? [], tape.id),
                  }),
                  true
                );
              }}
              style={{
                left: `${tape.x * settledZoom}px`,
                top: `${tape.y * settledZoom}px`,
                width: `${tape.width * settledZoom}px`,
                height: `${tape.height * settledZoom}px`,
                backgroundColor: tape.revealed ? 'rgba(15, 23, 42, 0.06)' : pal.hex,
                borderColor: pal.stripe,
                backgroundImage: tape.revealed
                  ? undefined
                  : 'repeating-linear-gradient(-45deg, transparent, transparent 7px, rgba(255,255,255,0.12) 7px, rgba(255,255,255,0.12) 10px)',
              }}
              className={`absolute z-19 rounded-[3px] transition-opacity ${
                tape.revealed
                  ? 'border border-dashed opacity-75'
                  : 'border shadow-[0_2px_6px_rgba(0,0,0,0.22)] opacity-98'
              } ${isTappable ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'}`}
            >
              {!tape.revealed && tape.width * settledZoom >= 54 && (
                <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold tracking-wide text-white/80 uppercase select-none">
                  Tap to Reveal
                </span>
              )}
            </div>
          );
        })}

        {/* Active Write-to-Font subtle badge on active page */}
        {isActivePage &&
          neatWritingMode === 'font' &&
          (activeTool === 'pen' || activeTool === 'fountain') && (
            <div
              data-testid="page-write-to-font-badge"
              className="pointer-events-none absolute top-2.5 right-2.5 z-20 px-2.5 py-1 rounded-md bg-blue-600/92 text-white text-[10.5px] font-semibold shadow-sm tracking-tight"
            >
              Aa Write → Font ({getHandwritingFontOption(handwritingFont).label})
            </div>
          )}

        {/* Layer 5: Lasso Selection Bounding Box & Actions */}
        {pageSelection && (
          <div
            className="absolute z-20 pointer-events-none border-2 border-dashed border-blue-500 bg-blue-500/5 rounded-sm"
            style={{
              left: `${pageSelection.bounds.x * settledZoom}px`,
              top: `${pageSelection.bounds.y * settledZoom}px`,
              width: `${pageSelection.bounds.width * settledZoom}px`,
              height: `${pageSelection.bounds.height * settledZoom}px`,
            }}
          >
            <div className="absolute -top-10 left-0 flex items-center gap-1 bg-[#141820] text-white border border-white/15 px-1.5 py-1 rounded-lg shadow-xl pointer-events-auto">
              {pageSelection.strokeIds.length > 0 && (
                <>
                  <button
                    type="button"
                    data-testid="lasso-smooth-ink-btn"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      handleBeautifySelection();
                    }}
                    aria-label="Straighten and smooth selected handwriting"
                    className="h-6 px-2 hover:bg-white/12 text-slate-200 rounded text-[11px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Wand2 className="w-3 h-3 text-blue-300" />
                    <span>Smooth Ink</span>
                  </button>
                  <div className="w-px h-4 bg-white/15" />
                  <select
                    aria-label="Conversion font style"
                    value={lassoFontId}
                    onClick={(ev) => ev.stopPropagation()}
                    onChange={(ev) => setLassoFontId(ev.target.value as HandwritingFontId)}
                    className="h-6 bg-white/10 text-slate-100 rounded px-1.5 text-[11px] outline-none border border-white/12"
                  >
                    {HANDWRITING_FONTS.map((f) => (
                      <option key={f.id} value={f.id} className="text-slate-900">
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-testid="lasso-convert-font-btn"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      handleConvertSelectionToFont(lassoFontId);
                    }}
                    aria-label="Convert circled writing into selected font"
                    className="h-6 px-2 bg-blue-600 hover:bg-blue-500 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Convert → Font</span>
                  </button>
                  <div className="w-px h-4 bg-white/15" />
                </>
              )}
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  handleDuplicateSelection();
                }}
                aria-label="Duplicate selection"
                className="p-1 hover:bg-white/15 rounded transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  handleDeleteSelection();
                }}
                aria-label="Delete selection"
                className="p-1 hover:bg-red-500/30 text-red-300 rounded transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {pdfError && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/95 text-red-600 text-sm font-medium p-6">
            {pdfError}
          </div>
        )}
      </div>

      {/* Guaranteed Visible Live Precision Writing & Circular Eraser Cursor Follower */}
      {isFollowerTool && (
        <div
          ref={cursorFollowerRef}
          data-testid="live-cursor-follower"
          aria-hidden="true"
          className="pointer-events-none absolute z-50 left-0 top-0 opacity-0 will-change-transform select-none"
          style={{ transform: 'translate3d(-9999px, -9999px, 0)' }}
        >
          {activeTool === 'eraser' && (
            <div
              data-testid="circular-eraser-cursor"
              style={{
                width: `${Math.max(16, Math.round(eraserRadius * 2 * zoom))}px`,
                height: `${Math.max(16, Math.round(eraserRadius * 2 * zoom))}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.85),0_2px_8px_rgba(0,0,0,0.35)] bg-sky-400/25 flex items-center justify-center transition-[width,height] duration-75"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-slate-900 border border-white block" />
            </div>
          )}

          {(activeTool === 'pen' || activeTool === 'fountain') && (
            <div
              data-testid="precision-pen-cursor"
              style={{
                width: `${Math.max(7, Math.min(24, Math.round(strokeWidth * zoom + 3)))}px`,
                height: `${Math.max(7, Math.min(24, Math.round(strokeWidth * zoom + 3)))}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="rounded-full border-[1.5px] border-white shadow-[0_0_0_1.2px_rgba(15,23,42,0.9),0_1px_3px_rgba(0,0,0,0.45)] flex items-center justify-center p-0.5"
            >
              <span
                className="w-full h-full rounded-full block"
                style={{ backgroundColor: penColor }}
              />
            </div>
          )}

          {activeTool === 'highlighter' && (
            <div
              data-testid="highlighter-cursor"
              style={{
                width: `${Math.max(12, Math.min(36, Math.round(highlighterWidth * zoom)))}px`,
                height: `${Math.max(12, Math.min(36, Math.round(highlighterWidth * zoom)))}px`,
                transform: 'translate(-50%, -50%)',
                backgroundColor: penColor,
              }}
              className="rounded-full border-[1.5px] border-white/95 shadow-[0_0_0_1.2px_rgba(15,23,42,0.7)] opacity-65 block"
            />
          )}

          {activeTool === 'shape' && (
            <div
              style={{ transform: 'translate(-50%, -50%)' }}
              className="w-4 h-4 flex items-center justify-center"
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white shadow-[0_0_0_1.2px_rgba(15,23,42,0.85)] block"
                style={{ backgroundColor: penColor }}
              />
            </div>
          )}

          {activeTool === 'laser' && (
            <div
              style={{ transform: 'translate(-50%, -50%)' }}
              className="w-4 h-4 flex items-center justify-center"
            >
              <span className="w-3.5 h-3.5 rounded-full bg-red-500 border border-white shadow-[0_0_12px_rgba(239,68,68,0.95)] block" />
            </div>
          )}
        </div>
      )}
    </div>
  );
});
