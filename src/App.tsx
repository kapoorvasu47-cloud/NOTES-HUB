import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  GraduationCap,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Redo2,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AnnotationToolbar } from './components/AnnotationToolbar';
import { AudioRecorderBar } from './components/AudioRecorderBar';
import { FloatingToolDock } from './components/FloatingToolDock';
import { JeeMainsModal } from './components/JeeMainsModal';
import { JournalHomeView } from './components/JournalHomeView';
import { NotePageCanvas } from './components/NotePageCanvas';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PageOptionsMenu } from './components/PageOptionsMenu';
import { PageSidebar } from './components/PageSidebar';
import { PrecisionRulerOverlay } from './components/PrecisionRulerOverlay';
import { SearchPanel } from './components/SearchPanel';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SplitPdfPane } from './components/SplitPdfPane';
import { TemplatePickerModal } from './components/TemplatePickerModal';
import { TopTabBar } from './components/TopTabBar';
import {
  DEFAULT_SPLIT_RATIO,
  addPdfToSplitList,
  clampSplitRatio,
  computeSplitRatioFromPointer,
  removePdfFromSplitList,
  type SplitPdfSide,
} from './utils/splitWorkspace';
import {
  resolveDockPlacement,
  type DockEdge,
  type ToolDockPosition,
} from './utils/toolDock';
import type {
  CoverStyle,
  EraserMode,
  FolderItem,
  HandwritingFontId,
  HistorySnapshot,
  LaserMode,
  NeatWritingMode,
  NotebookDocument,
  PageData,
  PageOrientation,
  PaperStyle,
  PaperTone,
  SelectionState,
  ShapeKind,
  ToolType,
  WorkspaceTheme,
} from './types/notes';
import { exportNotebookToPdf, exportPageToPng } from './utils/exportDocument';
import {
  normalizeSmoothingStrength,
  straightenAndBeautifyStrokes,
  type SmoothingLevel,
} from './utils/handwritingBeautifier';
import { DEFAULT_HANDWRITING_FONT } from './utils/handwritingFonts';
import { convertHandwrittenStrokesToTextItem } from './utils/handwritingRecognition';
import { createId, createSamplePdfBytes } from './utils/inkGeometry';
import { clonePageForCopy, movePageInList, rotatePage90 } from './utils/pageOperations';
import { getPdfMetadata } from './utils/pdfEngine';
import { DEFAULT_RULER_STATE, type RulerState } from './utils/rulerGeometry';
import type { StickerCatalogEntry } from './utils/stickers';
import {
  DEFAULT_STICKY_COLOR,
  DEFAULT_STICKY_SIZE,
  getStickyNotePalette,
} from './utils/stickyNotes';
import {
  DEFAULT_STUDY_TAPE_COLOR,
  setAllStudyTapesRevealed,
} from './utils/studyTape';
import {
  createBlankNotebook,
  createBlankPage,
  deleteFolderRecord,
  deleteNotebook,
  ensureSeedWorkspace,
  getPdfBytes,
  JOURNAL_COVER_COLORS,
  saveFolder,
  saveNotebook,
  savePdfBytes,
  saveWorkspacePrefs,
} from './utils/storage';
import { getPaperDimensions, resolvePaperTone } from './utils/templates';
import { parseWorkspaceBackup, serializeWorkspaceBackup } from './utils/workspaceBackup';
import {
  JEE_EXAM_PRESETS,
  computeJeeScore,
  formatExamClock,
  formatJeeFormulaCardForPage,
  type JeeExamPreset,
  type JeeFormulaCard,
  type JeeScoreState,
} from './utils/jeeMains';
import {
  clampPrecisionZoom,
  computeWheelZoomFactor,
  moderateWheelScrollDelta,
  stepZoomLevel,
} from './utils/zoomAndScroll';

const MAX_HISTORY = 40;

export default function App() {
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'home' | 'editor'>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'editor';
    }
    return 'home';
  });
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [notebooks, setNotebooks] = useState<NotebookDocument[]>([]);
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeTabId, setActiveTabId] = useState<string>('');
  const [theme, setTheme] = useState<WorkspaceTheme>('navy');

  const [activeTool, setActiveTool] = useState<ToolType>('pen');
  const [activeShapeKind, setActiveShapeKind] = useState<ShapeKind>('rectangle');
  const [shapeFilled, setShapeFilled] = useState<boolean>(false);
  const [eraserMode, setEraserMode] = useState<EraserMode>('stroke');
  const [eraserAutoDeselect, setEraserAutoDeselect] = useState<boolean>(false);
  const [laserMode, setLaserMode] = useState<LaserMode>('line');
  const [activeStickyColor, setActiveStickyColor] = useState<string>(DEFAULT_STICKY_COLOR);
  const [activeTapeColor, setActiveTapeColor] = useState<string>(DEFAULT_STUDY_TAPE_COLOR);
  const [rulerState, setRulerState] = useState<RulerState>(DEFAULT_RULER_STATE);
  const [audioBarOpen, setAudioBarOpen] = useState<boolean>(false);
  const [recentStickerIds, setRecentStickerIds] = useState<string[]>([
    'sticky-cream',
    'sticker-cloud',
    'sticker-book',
    'sticker-badge-100',
  ]);
  const [penColor, setPenColor] = useState<string>('#1E293B');
  const [strokeWidth, setStrokeWidth] = useState<number>(3.5);
  const [highlighterWidth, setHighlighterWidth] = useState<number>(18);
  const [eraserRadius, setEraserRadius] = useState<number>(16);
  const [toolDock, setToolDock] = useState<ToolDockPosition>({
    edge: 'left',
    orientation: 'vertical',
    x: 14,
    y: 68,
  });
  const [smoothingLevel, setSmoothingLevel] = useState<SmoothingLevel>(300);
  const [holdToShape, setHoldToShape] = useState<boolean>(true);
  const [scratchOutToErase, setScratchOutToErase] = useState<boolean>(true);
  const [neatWritingMode, setNeatWritingMode] = useState<NeatWritingMode>('ink');
  const [handwritingFont, setHandwritingFont] = useState<HandwritingFontId>(DEFAULT_HANDWRITING_FONT);
  const [isConvertingHandwriting, setIsConvertingHandwriting] = useState<boolean>(false);
  const [alignObjects, setAlignObjects] = useState<boolean>(false);
  const [scrollDirection, setScrollDirection] = useState<'vertical' | 'horizontal'>('vertical');
  const [copiedPage, setCopiedPage] = useState<PageData | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState<boolean>(false);
  const [pageJumpOpen, setPageJumpOpen] = useState<boolean>(false);
  const [pageJumpInput, setPageJumpInput] = useState<string>('1');
  const [templateModalState, setTemplateModalState] = useState<{
    open: boolean;
    mode: 'create-notebook' | 'change-page' | 'edit-cover';
    initialTab: 'cover' | 'paper';
    targetNotebookId?: string;
  }>({
    open: false,
    mode: 'create-notebook',
    initialTab: 'cover',
  });
  const [zoom, setZoom] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 860) {
      return Math.max(0.42, Number(((window.innerWidth - 36) / 816).toFixed(2)));
    }
    return 0.92;
  });

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [importProgress, setImportProgress] = useState<{ current: number; total: number } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [activePageId, setActivePageId] = useState<string>('');
  const [selection, setSelection] = useState<SelectionState | null>(null);

  // JEE Mains Study Suite state
  const [jeeModalOpen, setJeeModalOpen] = useState<boolean>(false);
  const [jeePinnedHudOpen, setJeePinnedHudOpen] = useState<boolean>(false);
  const [jeePresetId, setJeePresetId] = useState<string>(JEE_EXAM_PRESETS[0].id);
  const [jeeTimerMode, setJeeTimerMode] = useState<'countdown' | 'stopwatch'>(
    JEE_EXAM_PRESETS[0].mode
  );
  const [jeeTimerSeconds, setJeeTimerSeconds] = useState<number>(
    JEE_EXAM_PRESETS[0].durationSec
  );
  const [jeeTimerRunning, setJeeTimerRunning] = useState<boolean>(false);
  const [jeeScore, setJeeScore] = useState<JeeScoreState>({
    correct: 0,
    wrong: 0,
    skipped: 0,
  });
  const [jeeOmrAnswers, setJeeOmrAnswers] = useState<Record<number, 'A' | 'B' | 'C' | 'D'>>({});

  const jeeScoreMetrics = useMemo(() => computeJeeScore(jeeScore), [jeeScore]);

  useEffect(() => {
    if (!jeeTimerRunning) return;
    const timerId = window.setInterval(() => {
      setJeeTimerSeconds((prev) => {
        if (jeeTimerMode === 'countdown') {
          if (prev <= 1) {
            setJeeTimerRunning(false);
            return 0;
          }
          return prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [jeeTimerRunning, jeeTimerMode]);

  const [pdfBytesMap, setPdfBytesMap] = useState<Map<string, Uint8Array>>(new Map());
  const [undoStacks, setUndoStacks] = useState<Record<string, HistorySnapshot[]>>({});
  const [redoStacks, setRedoStacks] = useState<Record<string, HistorySnapshot[]>>({});

  // Split-screen PDF reader + writing state (both panes share full writing & annotation tools)
  const [splitEnabled, setSplitEnabled] = useState<boolean>(false);
  const [splitRatio, setSplitRatio] = useState<number>(DEFAULT_SPLIT_RATIO);
  const [splitPdfSide, setSplitPdfSide] = useState<SplitPdfSide>('left');
  const [splitPdfIds, setSplitPdfIds] = useState<string[]>([]);
  const [activeSplitPdfId, setActiveSplitPdfId] = useState<string>('');
  const [activeSplitPageId, setActiveSplitPageId] = useState<string>('');
  const [focusedPane, setFocusedPane] = useState<'primary' | 'split'>('primary');
  const [splitZoom, setSplitZoom] = useState<number>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 860) {
      return 0.48;
    }
    return 0.72;
  });
  const [isResizingSplit, setIsResizingSplit] = useState<boolean>(false);

  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const splitPdfInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const deskScrollRef = useRef<HTMLElement | null>(null);
  const splitScrollRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const writingPaneRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef<number>(zoom);
  zoomRef.current = zoom;
  const splitZoomRef = useRef<number>(splitZoom);
  splitZoomRef.current = splitZoom;
  const pendingPrimaryAnchorRef = useRef<{ docX: number; docY: number; ax: number; ay: number } | null>(
    null
  );
  const pendingSplitAnchorRef = useRef<{ docX: number; docY: number; ax: number; ay: number } | null>(
    null
  );

  const applyZoomWithAnchor = useCallback(
    (
      targetPane: 'primary' | 'split',
      nextZoomRaw: number,
      anchorClientX?: number,
      anchorClientY?: number
    ) => {
      const nextZoom = clampPrecisionZoom(nextZoomRaw);
      const prevZoom = targetPane === 'split' ? splitZoomRef.current : zoomRef.current;
      if (Math.abs(nextZoom - prevZoom) < 0.0002) return;

      const scroller = targetPane === 'split' ? splitScrollRef.current : deskScrollRef.current;
      if (scroller) {
        const rect = scroller.getBoundingClientRect();
        const ax = anchorClientX !== undefined ? anchorClientX - rect.left : scroller.clientWidth / 2;
        const ay = anchorClientY !== undefined ? anchorClientY - rect.top : scroller.clientHeight / 2;
        const anchorData = {
          docX: (scroller.scrollLeft + ax) / prevZoom,
          docY: (scroller.scrollTop + ay) / prevZoom,
          ax,
          ay,
        };
        if (targetPane === 'split') {
          pendingSplitAnchorRef.current = anchorData;
        } else {
          pendingPrimaryAnchorRef.current = anchorData;
        }
      }
      if (targetPane === 'split') {
        splitZoomRef.current = nextZoom;
        setSplitZoom(nextZoom);
      } else {
        zoomRef.current = nextZoom;
        setZoom(nextZoom);
      }
    },
    []
  );


  // Smooth Roaming & Inertia Drag Panning
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startScrollLeft: number;
    startScrollTop: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
    targetEl: HTMLElement | null;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startScrollLeft: 0,
    startScrollTop: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    vx: 0,
    vy: 0,
    targetEl: null,
  });
  const panInertiaRafRef = useRef<number | null>(null);
  const [isSpaceHeld, setIsSpaceHeld] = useState(false);
  const [isPanDragging, setIsPanDragging] = useState(false);

  const stopPanInertia = useCallback(() => {
    if (panInertiaRafRef.current !== null) {
      cancelAnimationFrame(panInertiaRafRef.current);
      panInertiaRafRef.current = null;
    }
  }, []);

  const startPanInertia = useCallback((el: HTMLElement, initVx: number, initVy: number) => {
    stopPanInertia();
    let vx = initVx;
    let vy = initVy;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.08) return;
    const maxSpeed = 3.2;
    if (speed > maxSpeed) {
      vx = (vx / speed) * maxSpeed;
      vy = (vy / speed) * maxSpeed;
    }

    let lastTick = performance.now();
    const step = () => {
      const now = performance.now();
      const dt = Math.min(32, now - lastTick);
      lastTick = now;

      el.scrollLeft -= vx * dt;
      el.scrollTop -= vy * dt;

      vx *= Math.pow(0.92, dt / 16);
      vy *= Math.pow(0.92, dt / 16);

      if (Math.hypot(vx, vy) > 0.04) {
        panInertiaRafRef.current = requestAnimationFrame(step);
      } else {
        panInertiaRafRef.current = null;
      }
    };
    panInertiaRafRef.current = requestAnimationFrame(step);
  }, [stopPanInertia]);

  const handleDeskPointerDown = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const isPanTool = activeTool === 'pan';
    const isMiddleClick = e.button === 1;
    const isSpacePan = isSpaceHeld && e.button === 0;

    if (!isPanTool && !isMiddleClick && !isSpacePan) return;

    stopPanInertia();
    const scroller = deskScrollRef.current;
    if (!scroller) return;

    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    panDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: scroller.scrollLeft,
      startScrollTop: scroller.scrollTop,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
      vx: 0,
      vy: 0,
      targetEl: scroller,
    };
    setIsPanDragging(true);
  }, [activeTool, isSpaceHeld, stopPanInertia]);

  const handleDeskPointerMove = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const meta = panDragRef.current;
    if (!meta.active || !meta.targetEl) return;

    e.preventDefault();
    const now = performance.now();
    const dt = Math.max(1, now - meta.lastTime);

    const dx = e.clientX - meta.startX;
    const dy = e.clientY - meta.startY;

    meta.targetEl.scrollLeft = meta.startScrollLeft - dx;
    meta.targetEl.scrollTop = meta.startScrollTop - dy;

    const instVx = (e.clientX - meta.lastX) / dt;
    const instVy = (e.clientY - meta.lastY) / dt;
    meta.vx = meta.vx * 0.35 + instVx * 0.65;
    meta.vy = meta.vy * 0.35 + instVy * 0.65;

    meta.lastX = e.clientX;
    meta.lastY = e.clientY;
    meta.lastTime = now;
  }, []);

  const handleDeskPointerUp = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const meta = panDragRef.current;
    if (!meta.active) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    meta.active = false;
    setIsPanDragging(false);

    if (meta.targetEl) {
      const elapsed = performance.now() - meta.lastTime;
      if (elapsed < 80) {
        startPanInertia(meta.targetEl, meta.vx, meta.vy);
      }
    }
  }, [startPanInertia]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && !(e.target as HTMLElement)?.isContentEditable) {
          setIsSpaceHeld(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpaceHeld(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useLayoutEffect(() => {
    const anchor = pendingPrimaryAnchorRef.current;
    if (!anchor) return;
    pendingPrimaryAnchorRef.current = null;
    const desk = deskScrollRef.current;
    if (!desk) return;
    desk.scrollLeft = Math.max(0, anchor.docX * zoom - anchor.ax);
    desk.scrollTop = Math.max(0, anchor.docY * zoom - anchor.ay);
  }, [zoom]);

  useLayoutEffect(() => {
    const anchor = pendingSplitAnchorRef.current;
    if (!anchor) return;
    pendingSplitAnchorRef.current = null;
    const splitEl = splitScrollRef.current;
    if (!splitEl) return;
    splitEl.scrollLeft = Math.max(0, anchor.docX * splitZoom - anchor.ax);
    splitEl.scrollTop = Math.max(0, anchor.docY * splitZoom - anchor.ay);
  }, [splitZoom]);

  // Coalesce Ctrl/Meta + wheel zoom at 60fps anchored to pointer, and moderate normal wheel scrolling smoothly
  useEffect(() => {
    if (loading || viewMode !== 'editor') return;

    const attachWheelZoomAndScroll = (el: HTMLElement | null, pane: 'primary' | 'split') => {
      if (!el) return () => {};
      let pendingFactor = 1;
      let lastClientX = 0;
      let lastClientY = 0;
      let zoomRaf: number | null = null;

      let pendingScrollDx = 0;
      let pendingScrollDy = 0;
      let scrollRaf: number | null = null;

      const tickScroll = () => {
        scrollRaf = null;
        if (Math.abs(pendingScrollDx) < 0.35 && Math.abs(pendingScrollDy) < 0.35) {
          pendingScrollDx = 0;
          pendingScrollDy = 0;
          return;
        }
        const stepX = Math.abs(pendingScrollDx) < 1 ? pendingScrollDx : pendingScrollDx * 0.32;
        const stepY = Math.abs(pendingScrollDy) < 1 ? pendingScrollDy : pendingScrollDy * 0.32;
        pendingScrollDx -= stepX;
        pendingScrollDy -= stepY;

        if (stepX !== 0) el.scrollLeft += stepX;
        if (stepY !== 0) el.scrollTop += stepY;

        scrollRaf = requestAnimationFrame(tickScroll);
      };

      const onWheel = (e: WheelEvent) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          setFocusedPane(pane);
          pendingFactor *= computeWheelZoomFactor(e.deltaY, e.deltaMode);
          lastClientX = e.clientX;
          lastClientY = e.clientY;
          if (zoomRaf === null) {
            zoomRaf = requestAnimationFrame(() => {
              zoomRaf = null;
              const factor = pendingFactor;
              pendingFactor = 1;
              const currentZoom = pane === 'split' ? splitZoomRef.current : zoomRef.current;
              applyZoomWithAnchor(pane, currentZoom * factor, lastClientX, lastClientY);
            });
          }
          return;
        }

        const targetEl = e.target as HTMLElement | null;
        if (
          targetEl &&
          (targetEl.tagName === 'TEXTAREA' ||
            targetEl.tagName === 'INPUT' ||
            targetEl.isContentEditable)
        ) {
          return;
        }

        e.preventDefault();
        stopPanInertia();
        const { dx, dy } = moderateWheelScrollDelta(e.deltaX, e.deltaY, e.deltaMode);
        pendingScrollDx = Math.max(-420, Math.min(420, pendingScrollDx + dx));
        pendingScrollDy = Math.max(-420, Math.min(420, pendingScrollDy + dy));
        if (scrollRaf === null) {
          scrollRaf = requestAnimationFrame(tickScroll);
        }
      };

      el.addEventListener('wheel', onWheel, { passive: false });
      return () => {
        el.removeEventListener('wheel', onWheel);
        if (zoomRaf !== null) cancelAnimationFrame(zoomRaf);
        if (scrollRaf !== null) cancelAnimationFrame(scrollRaf);
      };
    };

    const detachPrimary = attachWheelZoomAndScroll(deskScrollRef.current, 'primary');
    const detachSplit = splitEnabled
      ? attachWheelZoomAndScroll(splitScrollRef.current, 'split')
      : () => {};
    return () => {
      detachPrimary();
      detachSplit();
    };
  }, [viewMode, loading, splitEnabled, applyZoomWithAnchor, stopPanInertia]);

  // Initial workspace load & seeding
  useEffect(() => {
    let mounted = true;
    ensureSeedWorkspace()
      .then(async ({ notebooks: loaded, folders: loadedFolders, prefs }) => {
        if (!mounted) return;
        setNotebooks(loaded);
        setFolders(loadedFolders);
        setOpenTabIds(prefs.openTabIds);
        setActiveTabId(prefs.activeTabId);
        setActiveFolderId(prefs.activeFolderId ?? null);
        if (prefs.toolDock) {
          setToolDock(prefs.toolDock);
        }
        if (prefs.scrollDirection) {
          setScrollDirection(prefs.scrollDirection);
        }
        if (typeof prefs.alignObjects === 'boolean') {
          setAlignObjects(prefs.alignObjects);
        }
        if (typeof prefs.smoothingStrength === 'number') {
          setSmoothingLevel(prefs.smoothingStrength);
        }
        if (prefs.neatWritingMode) {
          setNeatWritingMode(prefs.neatWritingMode);
        }
        if (prefs.handwritingFont) {
          setHandwritingFont(prefs.handwritingFont);
        }
        if (typeof prefs.scratchOutToErase === 'boolean') {
          setScratchOutToErase(prefs.scratchOutToErase);
        }
        if (typeof prefs.splitEnabled === 'boolean') {
          setSplitEnabled(prefs.splitEnabled);
        }
        if (typeof prefs.splitRatio === 'number') {
          setSplitRatio(clampSplitRatio(prefs.splitRatio));
        }
        if (prefs.splitPdfSide) {
          setSplitPdfSide(prefs.splitPdfSide);
        }
        if (Array.isArray(prefs.splitPdfIds)) {
          setSplitPdfIds(prefs.splitPdfIds);
        }
        if (prefs.activeSplitPdfId) {
          setActiveSplitPdfId(prefs.activeSplitPdfId);
        }
        setTheme(prefs.theme);

        const activeDoc = loaded.find((n) => n.id === prefs.activeTabId) ?? loaded[0];
        if (activeDoc && activeDoc.pages[0]) {
          setActivePageId(activeDoc.pages[0].id);
        }

        // Preload PDF bytes for any PDFs referenced by notebooks
        const pdfIds = new Set<string>();
        for (const nb of loaded) {
          if (nb.pdfSourceId) pdfIds.add(nb.pdfSourceId);
          for (const p of nb.pages) {
            if (p.pdfSourceId) pdfIds.add(p.pdfSourceId);
          }
        }
        const entries: Array<[string, Uint8Array]> = [];
        for (const id of pdfIds) {
          const bytes = await getPdfBytes(id);
          if (bytes) entries.push([id, bytes]);
        }
        if (mounted) {
          setPdfBytesMap(new Map(entries));
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Workspace initialization failed:', err);
        if (mounted) {
          setErrorBanner('Failed to load local notebook storage.');
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Persist workspace prefs whenever tabs, active folder, tool dock, split layout, or settings change
  useEffect(() => {
    if (loading || !activeTabId) return;
    saveWorkspacePrefs({
      theme,
      openTabIds,
      activeTabId,
      activeFolderId,
      toolDock,
      scrollDirection,
      alignObjects,
      smoothingStrength: normalizeSmoothingStrength(smoothingLevel),
      neatWritingMode,
      handwritingFont,
      scratchOutToErase,
      splitEnabled,
      splitRatio,
      splitPdfSide,
      splitPdfIds,
      activeSplitPdfId,
    });
  }, [
    theme,
    openTabIds,
    activeTabId,
    activeFolderId,
    toolDock,
    scrollDirection,
    alignObjects,
    smoothingLevel,
    neatWritingMode,
    handwritingFont,
    scratchOutToErase,
    splitEnabled,
    splitRatio,
    splitPdfSide,
    splitPdfIds,
    activeSplitPdfId,
    loading,
  ]);

  const notebooksRef = useRef(notebooks);
  notebooksRef.current = notebooks;
  const foldersRef = useRef(folders);
  foldersRef.current = folders;

  const activeNotebook = useMemo(
    () =>
      notebooks.find((n) => n.id === activeTabId && !n.trashedAt) ??
      notebooks.find((n) => !n.trashedAt) ??
      notebooks[0] ??
      null,
    [notebooks, activeTabId]
  );

  const allPdfDocs = useMemo(
    () => notebooks.filter((n) => Boolean(n.pdfSourceId) && !n.trashedAt),
    [notebooks]
  );

  const openSplitPdfDocs = useMemo(
    () =>
      splitPdfIds
        .map((id) => allPdfDocs.find((d) => d.id === id))
        .filter((d): d is NotebookDocument => Boolean(d)),
    [splitPdfIds, allPdfDocs]
  );

  const activeSplitPdfDoc = useMemo(
    () => openSplitPdfDocs.find((d) => d.id === activeSplitPdfId) ?? openSplitPdfDocs[0] ?? null,
    [openSplitPdfDocs, activeSplitPdfId]
  );

  // Keep activePageId valid when switching primary tabs
  useEffect(() => {
    if (!activeNotebook) return;
    const hasPage = activeNotebook.pages.some((p) => p.id === activePageId);
    if (!hasPage && activeNotebook.pages[0]) {
      setActivePageId(activeNotebook.pages[0].id);
    }
    setSelection(null);
  }, [activeNotebook, activePageId]);

  // Keep activeSplitPageId valid when switching split PDF tabs
  useEffect(() => {
    if (!activeSplitPdfDoc) {
      if (activeSplitPageId) setActiveSplitPageId('');
      return;
    }
    const hasPage = activeSplitPdfDoc.pages.some((p) => p.id === activeSplitPageId);
    if (!hasPage && activeSplitPdfDoc.pages[0]) {
      setActiveSplitPageId(activeSplitPdfDoc.pages[0].id);
    }
  }, [activeSplitPdfDoc, activeSplitPageId]);

  // Reset focused pane back to primary when split closes or has no active PDF
  useEffect(() => {
    if ((!splitEnabled || !activeSplitPdfDoc) && focusedPane === 'split') {
      setFocusedPane('primary');
    }
  }, [splitEnabled, activeSplitPdfDoc, focusedPane]);

  const activePage = useMemo(() => {
    if (!activeNotebook) return null;
    return activeNotebook.pages.find((p) => p.id === activePageId) ?? activeNotebook.pages[0] ?? null;
  }, [activeNotebook, activePageId]);

  const isSplitPaneFocused =
    splitEnabled && focusedPane === 'split' && Boolean(activeSplitPdfDoc);
  const focusedDoc =
    isSplitPaneFocused && activeSplitPdfDoc ? activeSplitPdfDoc : activeNotebook;

  const focusedPage = useMemo(() => {
    if (!focusedDoc) return null;
    const targetPageId = isSplitPaneFocused ? activeSplitPageId : activePageId;
    return focusedDoc.pages.find((p) => p.id === targetPageId) ?? focusedDoc.pages[0] ?? null;
  }, [focusedDoc, isSplitPaneFocused, activeSplitPageId, activePageId]);

  const focusedZoom = isSplitPaneFocused ? splitZoom : zoom;

  const animateZoomTo = useCallback(
    (targetZoomRaw: number, pane?: 'primary' | 'split') => {
      const targetPane = pane ?? (isSplitPaneFocused ? 'split' : 'primary');
      const targetZoom = clampPrecisionZoom(targetZoomRaw);
      const startZoom = targetPane === 'split' ? splitZoomRef.current : zoomRef.current;
      if (Math.abs(targetZoom - startZoom) < 0.001) return;

      const scroller = targetPane === 'split' ? splitScrollRef.current : deskScrollRef.current;
      const rect = scroller?.getBoundingClientRect();
      const anchorX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const anchorY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;

      const startTime = performance.now();
      const duration = 160;

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const ease = 1 - Math.pow(1 - progress, 3);
        const cur = startZoom + (targetZoom - startZoom) * ease;
        applyZoomWithAnchor(targetPane, cur, anchorX, anchorY);
        if (progress < 1) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    },
    [applyZoomWithAnchor, isSplitPaneFocused]
  );

  const activeNotebookRef = useRef(activeNotebook);
  activeNotebookRef.current = activeNotebook;
  const activeSplitPdfDocRef = useRef(activeSplitPdfDoc);
  activeSplitPdfDocRef.current = activeSplitPdfDoc;
  const focusedDocRef = useRef(focusedDoc);
  focusedDocRef.current = focusedDoc;

  const setActivePageIdForPane = useCallback(
    (pageId: string, pane: 'primary' | 'split' = isSplitPaneFocused ? 'split' : 'primary') => {
      if (pane === 'split') {
        setActiveSplitPageId(pageId);
      } else {
        setActivePageId(pageId);
      }
    },
    [isSplitPaneFocused]
  );

  const schedulePersistNotebook = useCallback((doc: NotebookDocument) => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveNotebook(doc).catch((err) => console.error('Failed to save notebook:', err));
    }, 350);
  }, []);

  const updateDocumentPage = useCallback(
    (
      docId: string,
      pageId: string,
      updater: (prev: PageData) => PageData,
      recordHistory = true
    ) => {
      const targetDoc = notebooksRef.current.find((nb) => nb.id === docId);
      if (!targetDoc) return;

      if (recordHistory) {
        const snapshot = structuredClone(targetDoc.pages);
        setUndoStacks((prev) => {
          const currentStack = prev[docId] ?? [];
          return {
            ...prev,
            [docId]: [...currentStack.slice(-(MAX_HISTORY - 1)), snapshot],
          };
        });
        setRedoStacks((prev) => ({
          ...prev,
          [docId]: [],
        }));
      }

      setNotebooks((prevList) =>
        prevList.map((nb) => {
          if (nb.id !== docId) return nb;
          const updatedDoc: NotebookDocument = {
            ...nb,
            updatedAt: Date.now(),
            pages: nb.pages.map((p) => (p.id === pageId ? updater(p) : p)),
          };
          schedulePersistNotebook(updatedDoc);
          return updatedDoc;
        })
      );
    },
    [schedulePersistNotebook]
  );

  const handleUpdatePrimaryPage = useCallback(
    (pageId: string, updater: (prev: PageData) => PageData, recordHistory = true) => {
      const currentNb = activeNotebookRef.current;
      if (!currentNb) return;
      updateDocumentPage(currentNb.id, pageId, updater, recordHistory);
    },
    [updateDocumentPage]
  );

  const handleUpdateSplitPage = useCallback(
    (pageId: string, updater: (prev: PageData) => PageData, recordHistory = true) => {
      const currentSplit = activeSplitPdfDocRef.current;
      if (!currentSplit) return;
      updateDocumentPage(currentSplit.id, pageId, updater, recordHistory);
    },
    [updateDocumentPage]
  );

  const handleUpdateFocusedPage = useCallback(
    (pageId: string, updater: (prev: PageData) => PageData, recordHistory = true) => {
      const target = focusedDocRef.current;
      if (!target) return;
      updateDocumentPage(target.id, pageId, updater, recordHistory);
    },
    [updateDocumentPage]
  );

  const handleUndo = useCallback(() => {
    if (!focusedDoc) return;
    const docId = focusedDoc.id;
    const stack = undoStacks[docId] ?? [];
    if (stack.length === 0) return;

    const previousPages = stack[stack.length - 1];
    const currentSnapshot = structuredClone(focusedDoc.pages);

    setUndoStacks((prev) => ({
      ...prev,
      [docId]: stack.slice(0, -1),
    }));
    setRedoStacks((prev) => ({
      ...prev,
      [docId]: [...(prev[docId] ?? []), currentSnapshot],
    }));

    setSelection(null);
    setNotebooks((prevList) =>
      prevList.map((nb) => {
        if (nb.id !== docId) return nb;
        const updatedDoc: NotebookDocument = {
          ...nb,
          updatedAt: Date.now(),
          pages: previousPages,
        };
        schedulePersistNotebook(updatedDoc);
        return updatedDoc;
      })
    );
  }, [focusedDoc, undoStacks, schedulePersistNotebook]);

  const handleRedo = useCallback(() => {
    if (!focusedDoc) return;
    const docId = focusedDoc.id;
    const stack = redoStacks[docId] ?? [];
    if (stack.length === 0) return;

    const nextPages = stack[stack.length - 1];
    const currentSnapshot = structuredClone(focusedDoc.pages);

    setRedoStacks((prev) => ({
      ...prev,
      [docId]: stack.slice(0, -1),
    }));
    setUndoStacks((prev) => ({
      ...prev,
      [docId]: [...(prev[docId] ?? []), currentSnapshot],
    }));

    setSelection(null);
    setNotebooks((prevList) =>
      prevList.map((nb) => {
        if (nb.id !== docId) return nb;
        const updatedDoc: NotebookDocument = {
          ...nb,
          updatedAt: Date.now(),
          pages: nextPages,
        };
        schedulePersistNotebook(updatedDoc);
        return updatedDoc;
      })
    );
  }, [focusedDoc, redoStacks, schedulePersistNotebook]);

  const previousWritingToolRef = useRef<ToolType>('pen');

  const handleSelectTool = useCallback((tool: ToolType) => {
    setActiveTool((prev) => {
      if (tool === 'eraser' && prev !== 'eraser') {
        previousWritingToolRef.current = prev;
      } else if (tool !== 'eraser') {
        previousWritingToolRef.current = tool;
      }
      return tool;
    });
    setPenColor((prevColor) => {
      if (tool === 'highlighter' && prevColor === '#1E293B') return '#FACC15';
      if ((tool === 'pen' || tool === 'fountain') && prevColor === '#FACC15') return '#1E293B';
      return prevColor;
    });
  }, []);

  const handleStepPage = useCallback(
    (delta: -1 | 1) => {
      const doc = focusedDocRef.current;
      if (!doc || doc.pages.length === 0) return;
      const currentId = isSplitPaneFocused ? activeSplitPageId : activePageId;
      const idx = Math.max(0, doc.pages.findIndex((p) => p.id === currentId));
      const nextIdx = Math.max(0, Math.min(doc.pages.length - 1, idx + delta));
      const target = doc.pages[nextIdx];
      if (target && target.id !== currentId) {
        setActivePageIdForPane(target.id);
        document.getElementById(`page-container-${target.id}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }
    },
    [isSplitPaneFocused, activeSplitPageId, activePageId, setActivePageIdForPane]
  );

  // Global keyboard shortcuts (Undo, Redo, Search, Focus Mode, Tool hotkeys, Step size, Help)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (templateModalState.open) return;

      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        if (jeeModalOpen) {
          setJeeModalOpen(false);
        } else if (shortcutsOpen) {
          setShortcutsOpen(false);
        } else if (moreMenuOpen) {
          setMoreMenuOpen(false);
        } else if (pageJumpOpen) {
          setPageJumpOpen(false);
        } else if (searchOpen) {
          setSearchOpen(false);
        } else if (selection) {
          setSelection(null);
        } else if (focusMode) {
          setFocusMode(false);
        }
        return;
      }

      if (shortcutsOpen) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && viewMode === 'editor') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selection) {
        e.preventDefault();
        const ownerDoc =
          notebooksRef.current.find((nb) => nb.pages.some((p) => p.id === selection.pageId)) ??
          focusedDocRef.current;
        if (!ownerDoc) return;
        const strokeSet = new Set(selection.strokeIds);
        const shapeSet = new Set(selection.shapeIds);
        const textSet = new Set(selection.textIds);
        const imageSet = new Set(selection.imageIds);
        const stickySet = new Set(selection.stickyNoteIds ?? []);
        const stickerSet = new Set(selection.stickerIds ?? []);
        const tapeSet = new Set(selection.studyTapeIds ?? []);
        updateDocumentPage(
          ownerDoc.id,
          selection.pageId,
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
        setSelection(null);
        return;
      }

      if (viewMode !== 'editor' || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFocusMode((v) => {
          if (!v) setSelection(null);
          return !v;
        });
        return;
      }

      if (e.key === 'PageUp') {
        e.preventDefault();
        handleStepPage(-1);
        return;
      }
      if (e.key === 'PageDown') {
        e.preventDefault();
        handleStepPage(1);
        return;
      }

      if (e.shiftKey) return;

      const key = e.key.toLowerCase();
      const toolMap: Record<string, ToolType> = {
        p: 'pen',
        f: 'fountain',
        h: 'highlighter',
        e: 'eraser',
        l: 'lasso',
        t: 'text',
        s: 'shape',
        n: 'sticky-note',
        m: 'tape',
        r: 'laser',
        v: 'pan',
      };
      if (toolMap[key]) {
        e.preventDefault();
        handleSelectTool(toolMap[key]);
        return;
      }

      if (e.key === '[' || e.key === ']') {
        e.preventDefault();
        const dir = e.key === ']' ? 1 : -1;
        if (activeTool === 'eraser') {
          setEraserRadius((v) => Math.max(6, Math.min(48, v + dir * 4)));
        } else if (activeTool === 'highlighter') {
          setHighlighterWidth((v) => Math.max(8, Math.min(40, v + dir * 3)));
        } else {
          setStrokeWidth((v) => Math.max(1, Math.min(18, Number((v + dir * 0.8).toFixed(1)))));
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleSelectTool,
    handleStepPage,
    selection,
    updateDocumentPage,
    viewMode,
    activeTool,
    templateModalState.open,
    jeeModalOpen,
    shortcutsOpen,
    moreMenuOpen,
    pageJumpOpen,
    searchOpen,
    focusMode,
  ]);

  const handleAutoDeselectEraser = useCallback(() => {
    const fallback = previousWritingToolRef.current;
    setActiveTool(fallback && fallback !== 'eraser' ? fallback : 'pen');
  }, []);

  const handleCreateNotebook = useCallback(
    async (
      customTitle?: string,
      customStyle?: PaperStyle,
      targetFolderId?: string | null,
      coverColor?: string,
      coverStyle?: CoverStyle,
      options?: {
        includeCoverPage?: boolean;
        paperTone?: PaperTone;
        orientation?: PageOrientation;
      }
    ) => {
      const style = customStyle ?? (theme === 'navy' ? 'cream-grid' : 'dot');
      const count = notebooks.filter((n) => !n.pdfSourceId && !n.trashedAt).length + 1;
      const title = customTitle || `Untitled Notebook ${count}`;
      const folderId = targetFolderId !== undefined ? targetFolderId : activeFolderId;
      const color =
        coverColor ?? JOURNAL_COVER_COLORS[notebooks.length % JOURNAL_COVER_COLORS.length];

      const nb = createBlankNotebook(title, style, folderId, color, coverStyle ?? 'classic-spine', {
        includeCoverPage: options?.includeCoverPage ?? true,
        paperTone: options?.paperTone,
        orientation: options?.orientation,
      });
      await saveNotebook(nb);
      setNotebooks((prev) => [nb, ...prev]);
      setOpenTabIds((prev) => (prev.includes(nb.id) ? prev : [...prev, nb.id]));
      setActiveTabId(nb.id);
      setActivePageId(nb.pages[0].id);
      setViewMode('editor');
    },
    [notebooks, theme, activeFolderId]
  );

  const handleOpenNewNotebookModal = useCallback((initialTab: 'cover' | 'paper' = 'cover') => {
    setTemplateModalState({
      open: true,
      mode: 'create-notebook',
      initialTab,
    });
  }, []);

  const handleOpenCustomizeCoverModal = useCallback((notebookId: string) => {
    setTemplateModalState({
      open: true,
      mode: 'edit-cover',
      initialTab: 'cover',
      targetNotebookId: notebookId,
    });
  }, []);

  const handleOpenChangePageTemplateModal = useCallback(() => {
    setTemplateModalState({
      open: true,
      mode: 'change-page',
      initialTab: focusedPage?.isCover ? 'cover' : 'paper',
    });
  }, [focusedPage]);

  const handleApplyTemplateModal = useCallback(
    async (config: {
      title: string;
      paperStyle: PaperStyle;
      paperTone: PaperTone;
      orientation: PageOrientation;
      coverColor: string;
      coverStyle: CoverStyle;
      includeCoverPage: boolean;
    }) => {
      const { mode, targetNotebookId } = templateModalState;
      setTemplateModalState((prev) => ({ ...prev, open: false }));

      if (mode === 'create-notebook') {
        if (config.paperTone === 'dark' && penColor === '#1E293B') {
          setPenColor('#FFFFFF');
        } else if (config.paperTone !== 'dark' && penColor === '#FFFFFF') {
          setPenColor('#1E293B');
        }
        await handleCreateNotebook(
          config.title,
          config.paperStyle,
          activeFolderId,
          config.coverColor,
          config.coverStyle,
          {
            includeCoverPage: config.includeCoverPage,
            paperTone: config.paperTone,
            orientation: config.orientation,
          }
        );
        return;
      }

      if (mode === 'edit-cover' && targetNotebookId) {
        const target = notebooksRef.current.find((n) => n.id === targetNotebookId);
        if (!target) return;
        const dims = getPaperDimensions(config.orientation);
        const updated: NotebookDocument = {
          ...target,
          title: config.title || target.title,
          coverColor: config.coverColor,
          coverStyle: config.coverStyle,
          defaultPaperStyle: config.paperStyle,
          defaultPaperTone: config.paperTone,
          updatedAt: Date.now(),
          pages: target.pages.map((p) =>
            p.isCover
              ? {
                  ...p,
                  coverTitle: config.title || target.title,
                  coverColor: config.coverColor,
                  coverStyle: config.coverStyle,
                  width: dims.width,
                  height: dims.height,
                }
              : p
          ),
        };
        await saveNotebook(updated);
        setNotebooks((prev) => prev.map((n) => (n.id === targetNotebookId ? updated : n)));
        return;
      }

      if (mode === 'change-page' && focusedDoc && focusedPage && !focusedPage.pdfSourceId) {
        const docId = focusedDoc.id;
        const targetPageId = focusedPage.id;
        const dims = getPaperDimensions(config.orientation);
        const resolvedTone = resolvePaperTone(config.paperStyle, config.paperTone);
        if (resolvedTone === 'dark' && penColor === '#1E293B') {
          setPenColor('#FFFFFF');
        } else if (resolvedTone !== 'dark' && penColor === '#FFFFFF') {
          setPenColor('#1E293B');
        }

        setNotebooks((prevList) =>
          prevList.map((nb) => {
            if (nb.id !== docId) return nb;
            const updated: NotebookDocument = {
              ...nb,
              defaultPaperStyle: config.paperStyle,
              defaultPaperTone: resolvedTone,
              ...(focusedPage.isCover
                ? { coverColor: config.coverColor, coverStyle: config.coverStyle }
                : {}),
              updatedAt: Date.now(),
              pages: nb.pages.map((p) => {
                if (p.id !== targetPageId) return p;
                if (p.isCover) {
                  return {
                    ...p,
                    coverColor: config.coverColor,
                    coverStyle: config.coverStyle,
                    width: dims.width,
                    height: dims.height,
                  };
                }
                return {
                  ...p,
                  paperStyle: config.paperStyle,
                  paperTone: resolvedTone,
                  width: dims.width,
                  height: dims.height,
                };
              }),
            };
            schedulePersistNotebook(updated);
            return updated;
          })
        );
      }
    },
    [
      templateModalState,
      handleCreateNotebook,
      activeFolderId,
      focusedDoc,
      focusedPage,
      penColor,
      schedulePersistNotebook,
    ]
  );

  const handleImportPdfBytes = useCallback(
    async (fileName: string, bytes: Uint8Array, target: 'tab' | 'split' = 'tab') => {
      setErrorBanner(null);
      try {
        const pdfSourceId = createId('pdf');
        const meta = await getPdfMetadata(pdfSourceId, bytes);
        if (meta.numPages === 0) {
          throw new Error('Empty PDF');
        }

        await savePdfBytes(pdfSourceId, bytes);
        setPdfBytesMap((prev) => {
          const next = new Map(prev);
          next.set(pdfSourceId, bytes);
          return next;
        });

        const pages: PageData[] = meta.pageDimensions.map((dim, idx) => ({
          id: createId('page'),
          width: Math.max(400, dim.width),
          height: Math.max(400, dim.height),
          paperStyle: 'blank',
          pdfSourceId,
          pdfPageIndex: idx + 1,
          strokes: [],
          shapes: [],
          texts: [],
          images: [],
        }));

        const nb: NotebookDocument = {
          id: createId('nb'),
          title: fileName,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          defaultPaperStyle: 'blank',
          folderId: activeFolderId,
          coverColor: JOURNAL_COVER_COLORS[4],
          pdfSourceId,
          pdfFileName: fileName,
          pages,
        };

        await saveNotebook(nb);
        setNotebooks((prev) => [nb, ...prev]);

        if (target === 'split') {
          setSplitEnabled(true);
          setSplitPdfIds((prev) => addPdfToSplitList(prev, nb.id));
          setActiveSplitPdfId(nb.id);
          setViewMode('editor');
        } else {
          setOpenTabIds((prev) => [...prev, nb.id]);
          setActiveTabId(nb.id);
          setActivePageId(pages[0].id);
          setViewMode('editor');
        }
      } catch (err) {
        console.error('Failed to open PDF:', err);
        setErrorBanner(`Could not open "${fileName}". Make sure it is a valid, unencrypted PDF file.`);
      }
    },
    [activeFolderId]
  );

  const handlePdfFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'tab' | 'split' = 'tab'
  ) => {
    const inputEl = e.currentTarget;
    const files = Array.from(inputEl.files ?? []);
    if (files.length === 0) return;

    // Read all buffers into memory before clearing inputEl.value
    const loadedFiles = await Promise.all(
      files.map(async (file) => ({
        name: file.name,
        bytes: new Uint8Array(await file.arrayBuffer()),
      }))
    );
    inputEl.value = '';

    setImportProgress({ current: 0, total: loadedFiles.length });
    for (let i = 0; i < loadedFiles.length; i++) {
      setImportProgress({ current: i + 1, total: loadedFiles.length });
      await handleImportPdfBytes(loadedFiles[i].name, loadedFiles[i].bytes, target);
    }
    setImportProgress(null);
  };

  const handleLoadSamplePdf = async (target: 'tab' | 'split' = 'tab') => {
    const bytes = createSamplePdfBytes();
    await handleImportPdfBytes('Sample_Lecture_Notes.pdf', bytes, target);
  };

  const handleDropPdf = async (
    e: React.DragEvent<HTMLDivElement>,
    target: 'tab' | 'split' = 'tab'
  ) => {
    e.preventDefault();
    const pdfFiles = Array.from(e.dataTransfer.files ?? []).filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfFiles.length === 0) return;

    setImportProgress({ current: 0, total: pdfFiles.length });
    for (let i = 0; i < pdfFiles.length; i++) {
      setImportProgress({ current: i + 1, total: pdfFiles.length });
      const buffer = await pdfFiles[i].arrayBuffer();
      await handleImportPdfBytes(pdfFiles[i].name, new Uint8Array(buffer), target);
    }
    setImportProgress(null);
  };

  const handleBeautifyPage = useCallback(() => {
    if (!focusedPage || focusedPage.strokes.length === 0) return;
    handleUpdateFocusedPage(
      focusedPage.id,
      (prev) => ({
        ...prev,
        strokes: straightenAndBeautifyStrokes(prev.strokes),
      }),
      true
    );
  }, [focusedPage, handleUpdateFocusedPage]);

  const handleConvertStrokesToFont = useCallback(
    async (pageId: string, strokeIds: string[], fontOverride?: HandwritingFontId) => {
      if (strokeIds.length === 0) return;
      const ownerNb = notebooksRef.current.find((nb) =>
        nb.pages.some((p) => p.id === pageId)
      );
      const targetPage = ownerNb?.pages.find((p) => p.id === pageId);
      if (!ownerNb || !targetPage) return;

      const idSet = new Set(strokeIds);
      const strokesToConvert = targetPage.strokes.filter(
        (s) => idSet.has(s.id) && s.tool !== 'highlighter'
      );
      if (strokesToConvert.length === 0) return;

      setIsConvertingHandwriting(true);
      setErrorBanner(null);
      try {
        const textItem = await convertHandwrittenStrokesToTextItem(
          strokesToConvert,
          fontOverride ?? handwritingFont
        );
        if (!textItem) {
          return;
        }
        const convertedSet = new Set(strokesToConvert.map((s) => s.id));
        updateDocumentPage(
          ownerNb.id,
          pageId,
          (prev) => ({
            ...prev,
            strokes: prev.strokes.filter((s) => !convertedSet.has(s.id)),
            texts: [...prev.texts, textItem],
          }),
          true
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Handwriting conversion failed.';
        setErrorBanner(message);
      } finally {
        setIsConvertingHandwriting(false);
      }
    },
    [handwritingFont, updateDocumentPage]
  );

  const handleToggleWriteToFont = useCallback(() => {
    setNeatWritingMode((prev) => (prev === 'font' ? 'ink' : 'font'));
  }, []);

  const handleToggleAllStudyTapes = useCallback(
    (revealed: boolean) => {
      if (!focusedPage || (focusedPage.studyTapes?.length ?? 0) === 0) return;
      handleUpdateFocusedPage(
        focusedPage.id,
        (prev) => ({
          ...prev,
          studyTapes: setAllStudyTapesRevealed(prev.studyTapes ?? [], revealed),
        }),
        true
      );
    },
    [focusedPage, handleUpdateFocusedPage]
  );

  const handleConvertActivePageToFont = useCallback(() => {
    if (!focusedPage) return;
    const inkIds = focusedPage.strokes
      .filter((s) => s.tool !== 'highlighter')
      .map((s) => s.id);
    if (inkIds.length === 0) return;
    void handleConvertStrokesToFont(focusedPage.id, inkIds);
  }, [focusedPage, handleConvertStrokesToFont]);

  const handleClearActivePage = useCallback(() => {
    if (!focusedPage) return;
    if (
      focusedPage.strokes.length === 0 &&
      focusedPage.shapes.length === 0 &&
      focusedPage.texts.length === 0 &&
      focusedPage.images.length === 0 &&
      (focusedPage.stickyNotes?.length ?? 0) === 0 &&
      (focusedPage.stickers?.length ?? 0) === 0 &&
      (focusedPage.studyTapes?.length ?? 0) === 0
    ) {
      return;
    }
    handleUpdateFocusedPage(
      focusedPage.id,
      (prev) => ({
        ...prev,
        strokes: [],
        shapes: [],
        texts: [],
        images: [],
        stickyNotes: [],
        stickers: [],
        studyTapes: [],
      }),
      true
    );
  }, [focusedPage, handleUpdateFocusedPage]);

  const handlePickSticker = useCallback(
    (entry: StickerCatalogEntry) => {
      if (!focusedPage) return;
      const stickerId = createId('stk');
      const sx = Math.round((focusedPage.width - entry.defaultWidth) / 2);
      const sy = Math.round(focusedPage.height * 0.28);
      handleUpdateFocusedPage(
        focusedPage.id,
        (prev) => ({
          ...prev,
          stickers: [
            ...(prev.stickers ?? []),
            {
              id: stickerId,
              stickerId: entry.id,
              x: sx,
              y: sy,
              width: entry.defaultWidth,
              height: entry.defaultHeight,
            },
          ],
        }),
        true
      );
      setRecentStickerIds((prev) => [entry.id, ...prev.filter((id) => id !== entry.id)].slice(0, 12));
      setSelection({
        pageId: focusedPage.id,
        strokeIds: [],
        shapeIds: [],
        textIds: [],
        imageIds: [],
        stickyNoteIds: [],
        stickerIds: [stickerId],
        bounds: { x: sx, y: sy, width: entry.defaultWidth, height: entry.defaultHeight },
      });
      setActiveTool('sticker');
    },
    [focusedPage, handleUpdateFocusedPage]
  );

  const handleCreateQuickStickyNote = useCallback(
    (color: string) => {
      if (!focusedPage) return;
      const noteId = createId('sn');
      const pal = getStickyNotePalette(color);
      const nx = Math.round((focusedPage.width - DEFAULT_STICKY_SIZE.width) / 2);
      const ny = Math.round(focusedPage.height * 0.24);
      handleUpdateFocusedPage(
        focusedPage.id,
        (prev) => ({
          ...prev,
          stickyNotes: [
            ...(prev.stickyNotes ?? []),
            {
              id: noteId,
              x: nx,
              y: ny,
              width: DEFAULT_STICKY_SIZE.width,
              height: DEFAULT_STICKY_SIZE.height,
              color: pal.bg,
              text: '',
              fontSize: 20,
              textColor: pal.text,
            },
          ],
        }),
        true
      );
      setSelection({
        pageId: focusedPage.id,
        strokeIds: [],
        shapeIds: [],
        textIds: [],
        imageIds: [],
        stickyNoteIds: [noteId],
        stickerIds: [],
        bounds: {
          x: nx,
          y: ny,
          width: DEFAULT_STICKY_SIZE.width,
          height: DEFAULT_STICKY_SIZE.height,
        },
      });
      setActiveTool('sticky-note');
    },
    [focusedPage, handleUpdateFocusedPage]
  );

  const handleSelectJeePreset = useCallback((preset: JeeExamPreset) => {
    setJeePresetId(preset.id);
    setJeeTimerMode(preset.mode);
    setJeeTimerSeconds(preset.durationSec);
    setJeeTimerRunning(false);
  }, []);

  const handleResetJeeTimer = useCallback(() => {
    const preset = JEE_EXAM_PRESETS.find((p) => p.id === jeePresetId) ?? JEE_EXAM_PRESETS[0];
    setJeeTimerRunning(false);
    setJeeTimerMode(preset.mode);
    setJeeTimerSeconds(preset.durationSec);
  }, [jeePresetId]);

  const handleRecordJeeScore = useCallback(
    (action: 'correct' | 'wrong' | 'skip' | 'reset') => {
      if (action === 'reset') {
        setJeeScore({ correct: 0, wrong: 0, skipped: 0 });
        return;
      }
      setJeeScore((prev) => ({
        ...prev,
        correct: action === 'correct' ? prev.correct + 1 : prev.correct,
        wrong: action === 'wrong' ? prev.wrong + 1 : prev.wrong,
        skipped: action === 'skip' ? prev.skipped + 1 : prev.skipped,
      }));
    },
    []
  );

  const handleStampFormulaCard = useCallback(
    (card: JeeFormulaCard) => {
      if (!focusedPage) return;
      const targetPage =
        focusedPage.isCover && focusedDoc
          ? focusedDoc.pages.find((p) => !p.isCover) ?? focusedPage
          : focusedPage;

      if (targetPage.id !== focusedPage.id) {
        setActivePageIdForPane(targetPage.id);
        setTimeout(() => {
          document.getElementById(`page-container-${targetPage.id}`)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 40);
      }

      const textId = createId('txt');
      const boxW = Math.min(540, Math.round(targetPage.width * 0.78));
      const boxX = 72;
      const boxY = Math.min(targetPage.height - 240, 110 + targetPage.texts.length * 40);
      const formatted = formatJeeFormulaCardForPage(card);
      const isDarkPaper = targetPage.paperTone === 'dark';

      handleUpdateFocusedPage(
        targetPage.id,
        (prev) => ({
          ...prev,
          texts: [
            ...prev.texts,
            {
              id: textId,
              x: boxX,
              y: boxY,
              text: formatted,
              color: isDarkPaper ? '#F8FAFC' : '#0F172A',
              fontSize: 15,
              fontFamily: 'sans',
            },
          ],
        }),
        true
      );
      setSelection({
        pageId: targetPage.id,
        strokeIds: [],
        shapeIds: [],
        textIds: [textId],
        imageIds: [],
        stickyNoteIds: [],
        stickerIds: [],
        studyTapeIds: [],
        bounds: { x: boxX, y: boxY, width: boxW, height: 150 },
      });
    },
    [focusedDoc, focusedPage, handleUpdateFocusedPage, setActivePageIdForPane]
  );

  const handleStampJeeTagNote = useCallback(
    (label: string, color: string) => {
      if (!focusedPage) return;
      const targetPage =
        focusedPage.isCover && focusedDoc
          ? focusedDoc.pages.find((p) => !p.isCover) ?? focusedPage
          : focusedPage;

      if (targetPage.id !== focusedPage.id) {
        setActivePageIdForPane(targetPage.id);
        setTimeout(() => {
          document.getElementById(`page-container-${targetPage.id}`)?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 40);
      }

      const noteId = createId('sn');
      const pal = getStickyNotePalette(color);
      const noteW = 200;
      const noteH = 110;
      const nx = Math.round((targetPage.width - noteW) / 2);
      const ny = Math.min(
        targetPage.height - noteH - 60,
        Math.max(Math.round(targetPage.height * 0.22), 140 + targetPage.texts.length * 155)
      );
      handleUpdateFocusedPage(
        targetPage.id,
        (prev) => ({
          ...prev,
          stickyNotes: [
            ...(prev.stickyNotes ?? []),
            {
              id: noteId,
              x: nx,
              y: ny,
              width: noteW,
              height: noteH,
              color: pal.bg,
              text: label,
              fontSize: 18,
              textColor: pal.text,
            },
          ],
        }),
        true
      );
      setSelection({
        pageId: targetPage.id,
        strokeIds: [],
        shapeIds: [],
        textIds: [],
        imageIds: [],
        stickyNoteIds: [noteId],
        stickerIds: [],
        studyTapeIds: [],
        bounds: { x: nx, y: ny, width: noteW, height: noteH },
      });
      setActiveTool('sticky-note');
    },
    [focusedDoc, focusedPage, handleUpdateFocusedPage, setActivePageIdForPane]
  );

  const handleSetOmrAnswer = useCallback((qNum: number, option: 'A' | 'B' | 'C' | 'D' | null) => {
    setJeeOmrAnswers((prev) => {
      const next = { ...prev };
      if (option === null) {
        delete next[qNum];
      } else {
        next[qNum] = option;
      }
      return next;
    });
  }, []);

  const handleResetOmr = useCallback(() => {
    setJeeOmrAnswers({});
  }, []);

  const handleToggleBookmark = useCallback(() => {
    if (!focusedPage) return;
    handleUpdateFocusedPage(
      focusedPage.id,
      (prev) => ({ ...prev, bookmarked: !prev.bookmarked }),
      true
    );
  }, [focusedPage, handleUpdateFocusedPage]);

  const handleCopyPage = useCallback(() => {
    if (!focusedPage) return;
    setCopiedPage(structuredClone(focusedPage));
  }, [focusedPage]);

  const insertPageSnapshotAfterActive = useCallback(
    (clonedPage: PageData) => {
      if (!focusedDoc || !focusedPage) return;
      const docId = focusedDoc.id;
      const targetPane: 'primary' | 'split' = isSplitPaneFocused ? 'split' : 'primary';
      const insertAt = Math.max(
        1,
        focusedDoc.pages.findIndex((p) => p.id === focusedPage.id) + 1
      );
      setUndoStacks((prev) => ({
        ...prev,
        [docId]: [
          ...(prev[docId] ?? []).slice(-(MAX_HISTORY - 1)),
          structuredClone(focusedDoc.pages),
        ],
      }));
      setRedoStacks((prev) => ({ ...prev, [docId]: [] }));
      setNotebooks((prevList) =>
        prevList.map((nb) => {
          if (nb.id !== docId) return nb;
          const nextPages = [...nb.pages];
          nextPages.splice(insertAt, 0, clonedPage);
          const updated = { ...nb, updatedAt: Date.now(), pages: nextPages };
          schedulePersistNotebook(updated);
          return updated;
        })
      );
      setActivePageIdForPane(clonedPage.id, targetPane);
    },
    [focusedDoc, focusedPage, isSplitPaneFocused, schedulePersistNotebook, setActivePageIdForPane]
  );

  const handlePastePage = useCallback(() => {
    if (!copiedPage) return;
    insertPageSnapshotAfterActive(clonePageForCopy(copiedPage));
  }, [copiedPage, insertPageSnapshotAfterActive]);

  const handleDuplicatePage = useCallback(() => {
    if (!focusedPage) return;
    insertPageSnapshotAfterActive(clonePageForCopy(focusedPage));
  }, [focusedPage, insertPageSnapshotAfterActive]);

  const handleRotatePage = useCallback(
    (dir: 'cw' | 'ccw') => {
      if (!focusedPage) return;
      handleUpdateFocusedPage(focusedPage.id, (prev) => rotatePage90(prev, dir), true);
    },
    [focusedPage, handleUpdateFocusedPage]
  );

  const handleSetOutlineTitle = useCallback(
    (title: string | undefined) => {
      if (!focusedPage) return;
      handleUpdateFocusedPage(focusedPage.id, (prev) => ({ ...prev, outlineTitle: title }), true);
    },
    [focusedPage, handleUpdateFocusedPage]
  );

  const handleDeleteSpecificItems = useCallback(
    (kind: 'strokes' | 'shapes' | 'texts' | 'images' | 'stickyNotes' | 'stickers' | 'studyTapes') => {
      if (!focusedPage) return;
      handleUpdateFocusedPage(
        focusedPage.id,
        (prev) => ({
          ...prev,
          [kind]: [],
        }),
        true
      );
    },
    [focusedPage, handleUpdateFocusedPage]
  );

  const handleSnapDockEdge = useCallback(
    (edge: DockEdge) => {
      const ws = workspaceRef.current;
      const rect = ws?.getBoundingClientRect();
      const leftInset = sidebarOpen ? 240 : 0;
      const bounds = {
        width: rect?.width ?? 1280,
        height: rect?.height ?? 720,
        leftInset,
      };
      const dockVerticalSize = { width: 48, height: 468 };
      const dockHorizontalSize = { width: 468, height: 48 };
      const targetX =
        edge === 'left'
          ? leftInset + 10
          : edge === 'right'
            ? bounds.width - 10
            : (bounds.width + leftInset) / 2;
      const targetY =
        edge === 'top'
          ? 10
          : edge === 'bottom'
            ? bounds.height - 10
            : bounds.height / 2;
      setToolDock(
        resolveDockPlacement(
          targetX,
          targetY,
          dockVerticalSize,
          dockHorizontalSize,
          bounds,
          toolDock.orientation
        )
      );
    },
    [sidebarOpen, toolDock.orientation]
  );

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetDoc = focusedDocRef.current;
    if (!file || !focusedPage || !targetDoc) return;
    const targetDocId = targetDoc.id;
    const targetPageId = focusedPage.id;
    const targetPageWidth = focusedPage.width;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const maxW = Math.min(360, targetPageWidth * 0.6);
        const scale = img.width > maxW ? maxW / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        updateDocumentPage(
          targetDocId,
          targetPageId,
          (prev) => ({
            ...prev,
            images: [
              ...prev.images,
              {
                id: createId('img'),
                x: Math.round((prev.width - width) / 2),
                y: Math.round((prev.height - height) / 3),
                width,
                height,
                dataUrl,
              },
            ],
          }),
          true
        );
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleAddPageAfter = (afterIndex?: number) => {
    if (!focusedDoc) return;
    const docId = focusedDoc.id;
    const targetPane: 'primary' | 'split' = isSplitPaneFocused ? 'split' : 'primary';
    const currentPageId = isSplitPaneFocused ? activeSplitPageId : activePageId;
    const insertAt =
      typeof afterIndex === 'number'
        ? afterIndex + 1
        : Math.max(
            1,
            focusedDoc.pages.findIndex((p) => p.id === currentPageId) + 1
          );

    const newPage = createBlankPage(
      focusedDoc.defaultPaperStyle === 'blank' && focusedDoc.pdfSourceId
        ? theme === 'navy'
          ? 'cream-grid'
          : 'dot'
        : focusedDoc.defaultPaperStyle
    );

    setUndoStacks((prev) => ({
      ...prev,
      [docId]: [...(prev[docId] ?? []).slice(-(MAX_HISTORY - 1)), structuredClone(focusedDoc.pages)],
    }));

    setNotebooks((prevList) =>
      prevList.map((nb) => {
        if (nb.id !== docId) return nb;
        const nextPages = [...nb.pages];
        nextPages.splice(insertAt, 0, newPage);
        const updated = { ...nb, updatedAt: Date.now(), pages: nextPages };
        schedulePersistNotebook(updated);
        return updated;
      })
    );
    setActivePageIdForPane(newPage.id, targetPane);
    setTimeout(() => {
      document.getElementById(`page-container-${newPage.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 50);
  };

  const handleDeletePage = (pageId: string) => {
    if (!focusedDoc || focusedDoc.pages.length <= 1) return;
    const docId = focusedDoc.id;
    const targetPane: 'primary' | 'split' = isSplitPaneFocused ? 'split' : 'primary';
    const currentPageId = isSplitPaneFocused ? activeSplitPageId : activePageId;
    setUndoStacks((prev) => ({
      ...prev,
      [docId]: [...(prev[docId] ?? []).slice(-(MAX_HISTORY - 1)), structuredClone(focusedDoc.pages)],
    }));

    const remaining = focusedDoc.pages.filter((p) => p.id !== pageId);
    setNotebooks((prevList) =>
      prevList.map((nb) => {
        if (nb.id !== docId) return nb;
        const updated = { ...nb, updatedAt: Date.now(), pages: remaining };
        schedulePersistNotebook(updated);
        return updated;
      })
    );
    if (currentPageId === pageId && remaining[0]) {
      setActivePageIdForPane(remaining[0].id, targetPane);
    }
  };

  const handleMovePage = useCallback(
    (pageId: string, direction: 'up' | 'down') => {
      if (!focusedDoc) return;
      const docId = focusedDoc.id;
      const moved = movePageInList(focusedDoc.pages, pageId, direction);
      if (moved === focusedDoc.pages) return;

      setUndoStacks((prev) => ({
        ...prev,
        [docId]: [...(prev[docId] ?? []).slice(-(MAX_HISTORY - 1)), structuredClone(focusedDoc.pages)],
      }));
      setRedoStacks((prev) => ({ ...prev, [docId]: [] }));
      setNotebooks((prevList) =>
        prevList.map((nb) => {
          if (nb.id !== docId) return nb;
          const updated = { ...nb, updatedAt: Date.now(), pages: moved };
          schedulePersistNotebook(updated);
          return updated;
        })
      );
    },
    [focusedDoc, schedulePersistNotebook]
  );

  const handleChangePaperStyle = (style: PaperStyle) => {
    if (!focusedDoc || !focusedPage) return;
    const docId = focusedDoc.id;
    const targetPageId = focusedPage.id;

    setNotebooks((prevList) =>
      prevList.map((nb) => {
        if (nb.id !== docId) return nb;
        const updated: NotebookDocument = {
          ...nb,
          defaultPaperStyle: style,
          updatedAt: Date.now(),
          pages: nb.pages.map((p) =>
            p.id === targetPageId && !p.pdfSourceId ? { ...p, paperStyle: style } : p
          ),
        };
        schedulePersistNotebook(updated);
        return updated;
      })
    );
  };

  const handleCloseTab = (id: string) => {
    if (openTabIds.length <= 1) return;
    const nextTabs = openTabIds.filter((t) => t !== id);
    setOpenTabIds(nextTabs);
    if (activeTabId === id) {
      setActiveTabId(nextTabs[nextTabs.length - 1]);
    }
  };

  const handleRenameNotebook = (id: string, title: string) => {
    setNotebooks((prev) =>
      prev.map((nb) => {
        if (nb.id !== id) return nb;
        const updated = { ...nb, title, updatedAt: Date.now() };
        schedulePersistNotebook(updated);
        return updated;
      })
    );
  };

  const handleToggleFavoriteNotebook = useCallback(
    async (id: string) => {
      const target = notebooksRef.current.find((n) => n.id === id);
      if (!target) return;
      const updated: NotebookDocument = {
        ...target,
        favorite: !target.favorite,
        updatedAt: Date.now(),
      };
      await saveNotebook(updated);
      setNotebooks((prev) => prev.map((n) => (n.id === id ? updated : n)));
    },
    []
  );

  const handleDuplicateNotebook = useCallback(async (id: string) => {
    const target = notebooksRef.current.find((n) => n.id === id);
    if (!target) return;
    const now = Date.now();
    const copy: NotebookDocument = {
      ...structuredClone(target),
      id: createId('nb'),
      title: `${target.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
      trashedAt: null,
      pages: target.pages.map((p) => clonePageForCopy(p)),
    };
    await saveNotebook(copy);
    setNotebooks((prev) => [copy, ...prev]);
  }, []);

  const handleTrashNotebook = useCallback(
    async (id: string) => {
      const target = notebooksRef.current.find((n) => n.id === id);
      if (!target) return;
      const updated: NotebookDocument = {
        ...target,
        trashedAt: Date.now(),
        updatedAt: Date.now(),
      };
      await saveNotebook(updated);
      setNotebooks((prev) => prev.map((n) => (n.id === id ? updated : n)));

      const remainingActive = notebooksRef.current.filter((n) => n.id !== id && !n.trashedAt);
      const nextTabs = openTabIds.filter((t) => t !== id);
      const ensuredTabs =
        nextTabs.length > 0
          ? nextTabs
          : remainingActive.length > 0
            ? [remainingActive[0].id]
            : [];
      setOpenTabIds(ensuredTabs);
      if (activeTabId === id && ensuredTabs[0]) {
        setActiveTabId(ensuredTabs[0]);
      }
    },
    [openTabIds, activeTabId]
  );

  const handleRestoreNotebook = useCallback(async (id: string) => {
    const target = notebooksRef.current.find((n) => n.id === id);
    if (!target) return;
    const updated: NotebookDocument = {
      ...target,
      trashedAt: null,
      updatedAt: Date.now(),
    };
    await saveNotebook(updated);
    setNotebooks((prev) => prev.map((n) => (n.id === id ? updated : n)));
  }, []);

  const handleDeleteNotebookForever = useCallback(
    async (id: string) => {
      await deleteNotebook(id);
      const remaining = notebooksRef.current.filter((n) => n.id !== id);
      setNotebooks(remaining);
      const nextTabs = openTabIds.filter((t) => t !== id);
      const nonTrashed = remaining.filter((n) => !n.trashedAt);
      const ensuredTabs =
        nextTabs.length > 0 ? nextTabs : nonTrashed[0] ? [nonTrashed[0].id] : [];
      setOpenTabIds(ensuredTabs);
      if (activeTabId === id && ensuredTabs[0]) {
        setActiveTabId(ensuredTabs[0]);
      }
    },
    [openTabIds, activeTabId]
  );

  const handleSelectFromLibrary = (id: string) => {
    const target = notebooks.find((n) => n.id === id);
    if (!target || target.trashedAt) return;
    setOpenTabIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveTabId(id);
    if (target.pages[0]) {
      setActivePageId(target.pages[0].id);
    }
    setViewMode('editor');
  };

  const handleCreateFolder = async (name: string, parentId: string | null, color: string) => {
    const newFolder: FolderItem = {
      id: createId('folder'),
      name,
      parentId,
      color,
      createdAt: Date.now(),
    };
    await saveFolder(newFolder);
    setFolders((prev) => [...prev, newFolder]);
  };

  const handleRenameFolder = async (folderId: string, name: string) => {
    const existing = folders.find((f) => f.id === folderId);
    if (!existing) return;
    const updated = { ...existing, name };
    await saveFolder(updated);
    setFolders((prev) => prev.map((f) => (f.id === folderId ? updated : f)));
  };

  const handleDeleteFolder = async (folderId: string) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const fallbackParent = target.parentId ?? null;

    await deleteFolderRecord(folderId);

    // Move direct child folders and notebooks up to fallbackParent so nothing is lost
    const updatedChildFolders: FolderItem[] = [];
    setFolders((prev) =>
      prev
        .filter((f) => f.id !== folderId)
        .map((f) => {
          if (f.parentId === folderId) {
            const moved = { ...f, parentId: fallbackParent };
            updatedChildFolders.push(moved);
            return moved;
          }
          return f;
        })
    );
    for (const cf of updatedChildFolders) {
      await saveFolder(cf);
    }

    const updatedNotebooks: NotebookDocument[] = [];
    setNotebooks((prev) =>
      prev.map((nb) => {
        if (nb.folderId === folderId) {
          const moved = { ...nb, folderId: fallbackParent };
          updatedNotebooks.push(moved);
          return moved;
        }
        return nb;
      })
    );
    for (const nb of updatedNotebooks) {
      await saveNotebook(nb);
    }

    if (activeFolderId === folderId) {
      setActiveFolderId(fallbackParent);
    }
  };

  const handleMoveNotebook = async (notebookId: string, folderId: string | null) => {
    const target = notebooks.find((n) => n.id === notebookId);
    if (!target) return;
    const updated: NotebookDocument = {
      ...target,
      folderId,
      updatedAt: Date.now(),
    };
    await saveNotebook(updated);
    setNotebooks((prev) => prev.map((n) => (n.id === notebookId ? updated : n)));
  };

  const handleJumpToPage = (pageId: string) => {
    setActivePageIdForPane(pageId);
    document.getElementById(`page-container-${pageId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleOpenLibrary = useCallback(() => setViewMode('home'), []);
  const handleOpenPdfPicker = useCallback(() => pdfInputRef.current?.click(), []);
  const handleInsertImageClick = useCallback(() => imageInputRef.current?.click(), []);
  const handleToggleTheme = useCallback(
    () => setTheme((prev) => (prev === 'navy' ? 'light' : 'navy')),
    []
  );
  const handleToggleSidebar = useCallback(() => setSidebarOpen((v) => !v), []);
  const handleToggleSearch = useCallback(() => setSearchOpen((v) => !v), []);
  const handleToggleHoldToShape = useCallback(() => setHoldToShape((v) => !v), []);
  const handleToggleScratchOutToErase = useCallback(() => setScratchOutToErase((v) => !v), []);
  const handleToggleMoreMenu = useCallback(() => setMoreMenuOpen((v) => !v), []);
  const handleZoomChange = useCallback(
    (nextZ: number) => applyZoomWithAnchor(isSplitPaneFocused ? 'split' : 'primary', nextZ),
    [applyZoomWithAnchor, isSplitPaneFocused]
  );
  const handleCreateTabNotebook = useCallback(() => {
    handleOpenNewNotebookModal('cover');
  }, [handleOpenNewNotebookModal]);
  const handleExportPdf = useCallback(() => {
    if (!focusedDoc) return;
    exportNotebookToPdf(focusedDoc, pdfBytesMap);
  }, [focusedDoc, pdfBytesMap]);
  const handleExportPng = useCallback(() => {
    if (!focusedDoc || !focusedPage) return;
    const idx = focusedDoc.pages.findIndex((p) => p.id === focusedPage.id);
    exportPageToPng(focusedPage, focusedDoc.title, idx + 1, pdfBytesMap);
  }, [focusedDoc, focusedPage, pdfBytesMap]);

  const handleExportBackup = useCallback(() => {
    const json = serializeWorkspaceBackup(notebooksRef.current, foldersRef.current, pdfBytesMap);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `noteink-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [pdfBytesMap]);

  const handleImportBackup = useCallback(async (file: File) => {
    setErrorBanner(null);
    try {
      const raw = await file.text();
      const parsed = parseWorkspaceBackup(raw);
      if (parsed.notebooks.length === 0 && parsed.folders.length === 0) {
        throw new Error('Backup contains no notebooks or folders.');
      }
      for (const pdf of parsed.pdfs) {
        await savePdfBytes(pdf.id, pdf.bytes);
      }
      if (parsed.pdfs.length > 0) {
        setPdfBytesMap((prev) => {
          const next = new Map(prev);
          for (const pdf of parsed.pdfs) {
            next.set(pdf.id, pdf.bytes);
          }
          return next;
        });
      }
      for (const folder of parsed.folders) {
        await saveFolder(folder);
      }
      for (const nb of parsed.notebooks) {
        await saveNotebook(nb);
      }
      setFolders((prev) => {
        const map = new Map(prev.map((f) => [f.id, f]));
        for (const f of parsed.folders) map.set(f.id, f);
        return Array.from(map.values());
      });
      setNotebooks((prev) => {
        const map = new Map(prev.map((n) => [n.id, n]));
        for (const n of parsed.notebooks) map.set(n.id, n);
        return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not restore workspace backup.';
      setErrorBanner(msg);
    }
  }, []);

  const handleToggleSplit = useCallback(() => {
    setSplitEnabled((prev) => {
      const next = !prev;
      if (next) {
        const allPdfs = notebooks.filter((n) => Boolean(n.pdfSourceId));
        if (splitPdfIds.length === 0 && allPdfs.length > 0) {
          const preferredPdf =
            activeNotebook?.pdfSourceId
              ? activeNotebook
              : allPdfs.find((p) => openTabIds.includes(p.id)) ?? allPdfs[0];
          if (preferredPdf) {
            setSplitPdfIds([preferredPdf.id]);
            setActiveSplitPdfId(preferredPdf.id);
          }
        }
        // If user is currently viewing a PDF tab, switch writing side to a regular notebook if one exists
        if (activeNotebook?.pdfSourceId) {
          const writingNb =
            notebooks.find((n) => openTabIds.includes(n.id) && !n.pdfSourceId) ??
            notebooks.find((n) => !n.pdfSourceId);
          if (writingNb) {
            setOpenTabIds((tabs) => (tabs.includes(writingNb.id) ? tabs : [...tabs, writingNb.id]));
            setActiveTabId(writingNb.id);
          }
        }
      } else {
        setFocusedPane('primary');
      }
      return next;
    });
  }, [notebooks, splitPdfIds.length, activeNotebook, openTabIds]);

  const handleSelectSplitPdf = useCallback((id: string) => {
    setActiveSplitPdfId(id);
    setFocusedPane('split');
  }, []);

  const handleCloseSplitPdf = useCallback(
    (id: string) => {
      const res = removePdfFromSplitList(splitPdfIds, activeSplitPdfId, id);
      setSplitPdfIds(res.nextIds);
      setActiveSplitPdfId(res.nextActiveId);
    },
    [splitPdfIds, activeSplitPdfId]
  );

  const handleAddExistingSplitPdf = useCallback((id: string) => {
    setSplitPdfIds((prev) => addPdfToSplitList(prev, id));
    setActiveSplitPdfId(id);
    setSplitEnabled(true);
    setFocusedPane('split');
  }, []);

  const handleSplitDividerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = e.currentTarget;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setIsResizingSplit(true);

    let pendingClientX = e.clientX;
    let rafId: number | null = null;

    const flushSplitRatio = () => {
      rafId = null;
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      setSplitRatio(computeSplitRatioFromPointer(pendingClientX, rect.left, rect.width, splitPdfSide));
    };

    flushSplitRatio();

    const onMove = (ev: PointerEvent) => {
      pendingClientX = ev.clientX;
      if (rafId === null) {
        rafId = requestAnimationFrame(flushSplitRatio);
      }
    };
    const onEnd = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      setIsResizingSplit(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  const isNavy = theme === 'navy';
  const canUndo = Boolean(focusedDoc && (undoStacks[focusedDoc.id]?.length ?? 0) > 0);
  const canRedo = Boolean(focusedDoc && (redoStacks[focusedDoc.id]?.length ?? 0) > 0);
  const focusedPageIndex =
    focusedDoc && focusedPage
      ? Math.max(0, focusedDoc.pages.findIndex((p) => p.id === focusedPage.id))
      : 0;
  const focusedTotalPages = focusedDoc?.pages.length ?? 1;

  const modalTargetNotebook = useMemo(() => {
    if (templateModalState.mode === 'edit-cover' && templateModalState.targetNotebookId) {
      return notebooks.find((n) => n.id === templateModalState.targetNotebookId) ?? null;
    }
    return focusedDoc;
  }, [templateModalState, notebooks, focusedDoc]);

  const modalOrientation: PageOrientation =
    focusedPage && focusedPage.width > focusedPage.height ? 'landscape' : 'portrait';

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#1C1D21] text-slate-200 text-sm">
        Loading NoteInk Studio...
      </div>
    );
  }

  return (
    <div
      data-theme={theme}
      data-active-tool={activeTool}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => handleDropPdf(e, 'tab')}
      className={`h-screen w-screen flex flex-col overflow-hidden ${
        isNavy ? 'bg-[#1D1E22]' : 'bg-[#D9DCE2]'
      }`}
    >
      {/* Hidden File Pickers */}
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(e) => handlePdfFileChange(e, 'tab')}
        className="hidden"
        aria-label="Upload PDF files"
      />
      <input
        ref={splitPdfInputRef}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        onChange={(e) => handlePdfFileChange(e, 'split')}
        className="hidden"
        aria-label="Upload PDF files to split reader"
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileChange}
        className="hidden"
        aria-label="Upload image file"
      />

      {/* Library Home View or Document Editor */}
      {viewMode === 'home' ? (
        <>
          {errorBanner && (
            <div
              role="alert"
              className="px-4 py-2 bg-red-600 text-white text-xs font-medium flex items-center justify-between"
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="underline ml-4 text-white/90 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          )}
          <JournalHomeView
            folders={folders}
            notebooks={notebooks}
            openTabIds={openTabIds}
            activeTabId={activeTabId}
            activeFolderId={activeFolderId}
            theme={theme}
            onSelectFolder={setActiveFolderId}
            onOpenNotebook={handleSelectFromLibrary}
            onOpenNewNotebookModal={handleOpenNewNotebookModal}
            onOpenCustomizeCoverModal={handleOpenCustomizeCoverModal}
            onToggleFavoriteNotebook={handleToggleFavoriteNotebook}
            onDuplicateNotebook={handleDuplicateNotebook}
            onTrashNotebook={handleTrashNotebook}
            onRestoreNotebook={handleRestoreNotebook}
            onDeleteNotebookForever={handleDeleteNotebookForever}
            onRenameNotebook={handleRenameNotebook}
            onMoveNotebook={handleMoveNotebook}
            onCreateFolder={handleCreateFolder}
            onRenameFolder={handleRenameFolder}
            onDeleteFolder={handleDeleteFolder}
            onOpenPdfPicker={() => pdfInputRef.current?.click()}
            onLoadSamplePdf={() => handleLoadSamplePdf('tab')}
            onToggleTheme={handleToggleTheme}
            onExportBackup={handleExportBackup}
            onImportBackup={(file) => void handleImportBackup(file)}
            onOpenShortcuts={() => setShortcutsOpen(true)}
          />
        </>
      ) : (
        <>
          {!focusMode && (
            <TopTabBar
              notebooks={notebooks}
              openTabIds={openTabIds}
              activeTabId={activeTabId}
              theme={theme}
              splitEnabled={splitEnabled}
              splitPdfCount={openSplitPdfDocs.length}
              onSelectTab={setActiveTabId}
              onCloseTab={handleCloseTab}
              onCreateNotebook={handleCreateTabNotebook}
              onOpenLibrary={handleOpenLibrary}
              onOpenPdfPicker={handleOpenPdfPicker}
              onToggleSplit={handleToggleSplit}
              onRenameNotebook={handleRenameNotebook}
              onCustomizeCover={handleOpenCustomizeCoverModal}
              onToggleFavorite={handleToggleFavoriteNotebook}
              onExportPdf={handleExportPdf}
              onToggleTheme={handleToggleTheme}
            />
          )}

          {/* Matte Studio Annotation Toolbar */}
          {!focusMode && focusedDoc && focusedPage && (
            <>
              <AnnotationToolbar
                theme={theme}
                activeTool={activeTool}
                laserMode={laserMode}
                smoothingLevel={smoothingLevel}
                holdToShape={holdToShape}
                scratchOutToErase={scratchOutToErase}
                neatWritingMode={neatWritingMode}
                handwritingFont={handwritingFont}
                hasStrokesOnPage={focusedPage.strokes.length > 0}
                isConvertingHandwriting={isConvertingHandwriting}
                isBookmarked={Boolean(focusedPage.bookmarked)}
                sidebarOpen={sidebarOpen}
                moreMenuOpen={moreMenuOpen}
                rulerOpen={rulerState.open}
                audioBarOpen={audioBarOpen}
                jeeActive={jeeModalOpen || jeeTimerRunning || jeePinnedHudOpen}
                recentStickerIds={recentStickerIds}
                onSelectTool={handleSelectTool}
                onChangeLaserMode={setLaserMode}
                onPickSticker={handlePickSticker}
                onOpenJeeModal={() => setJeeModalOpen(true)}
                onChangeSmoothingLevel={setSmoothingLevel}
                onToggleHoldToShape={handleToggleHoldToShape}
                onToggleScratchOutToErase={handleToggleScratchOutToErase}
                onChangeNeatWritingMode={setNeatWritingMode}
                onChangeHandwritingFont={setHandwritingFont}
                onBeautifyPage={handleBeautifyPage}
                onConvertPageToFont={handleConvertActivePageToFont}
                onToggleBookmark={handleToggleBookmark}
                onToggleSidebar={handleToggleSidebar}
                onToggleSearch={handleToggleSearch}
                onToggleRuler={() =>
                  setRulerState((prev) => ({
                    ...prev,
                    open: !prev.open,
                  }))
                }
                onToggleAudioBar={() => setAudioBarOpen((v) => !v)}
                onAddPage={() => handleAddPageAfter()}
                onInsertImage={handleInsertImageClick}
                onExportPdf={handleExportPdf}
                onExportPng={handleExportPng}
                onToggleMoreMenu={handleToggleMoreMenu}
              />

              <AudioRecorderBar
                open={audioBarOpen}
                theme={theme}
                notebookId={focusedDoc.id}
                activePageId={focusedPage.id}
                activePageNumber={focusedPageIndex + 1}
                onJumpToPage={handleJumpToPage}
                onClose={() => setAudioBarOpen(false)}
              />
            </>
          )}

          {focusedDoc && focusedPage && (
            <PageOptionsMenu
              open={moreMenuOpen}
              pages={focusedDoc.pages}
              activePage={focusedPage}
              pageNumber={focusedPageIndex + 1}
              hasCopiedPage={Boolean(copiedPage)}
              alignObjects={alignObjects}
              scrollDirection={scrollDirection}
              currentDockEdge={toolDock.edge}
              onClose={() => setMoreMenuOpen(false)}
              onToggleBookmark={handleToggleBookmark}
              onCopyPage={handleCopyPage}
              onPastePage={handlePastePage}
              onDuplicatePage={handleDuplicatePage}
              onRotatePage={handleRotatePage}
              onSetOutlineTitle={handleSetOutlineTitle}
              onJumpToPage={handleJumpToPage}
              onChangePaperStyle={handleChangePaperStyle}
              onOpenTemplateModal={handleOpenChangePageTemplateModal}
              onDeleteSpecificItems={handleDeleteSpecificItems}
              onClearPage={handleClearActivePage}
              onMovePageToTrash={() => handleDeletePage(focusedPage.id)}
              onToggleAlignObjects={() => setAlignObjects((v) => !v)}
              onChangeScrollDirection={setScrollDirection}
              onSnapDockEdge={handleSnapDockEdge}
              onEnterFocusMode={() => {
                setSelection(null);
                setFocusMode(true);
              }}
              onOpenShortcuts={() => setShortcutsOpen(true)}
            />
          )}

          {importProgress && (
            <div className="px-4 py-1.5 bg-blue-600 text-white text-xs font-medium flex items-center justify-between">
              <span>
                Importing PDF {importProgress.current} of {importProgress.total}...
              </span>
            </div>
          )}

          {errorBanner && (
            <div
              role="alert"
              className="px-4 py-2 bg-red-600 text-white text-xs font-medium flex items-center justify-between"
            >
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="underline ml-4 text-white/90 hover:text-white"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Main Workspace: Thumbnails Sidebar + Contextual FloatingToolDock + Floating Undo/Redo & Page Pill + Split/Writing Canvas */}
          <div ref={workspaceRef} className="flex-1 flex min-h-0 relative">
            {!focusMode && sidebarOpen && focusedDoc && focusedPage && (
              <PageSidebar
                pages={focusedDoc.pages}
                activePageId={focusedPage.id}
                notebookTitle={focusedDoc.title}
                theme={theme}
                pdfBytesMap={pdfBytesMap}
                onSelectPage={handleJumpToPage}
                onAddPageAfter={(idx) => handleAddPageAfter(idx)}
                onDeletePage={handleDeletePage}
                onMovePage={handleMovePage}
              />
            )}

            {/* Floating Top-Left Undo / Redo Pill */}
            {!focusMode && focusedDoc && (
              <div
                style={{ left: `${sidebarOpen ? 204 : 12}px` }}
                className="absolute top-3 z-30 h-9 px-1.5 rounded-full bg-[#242426]/92 text-slate-100 border border-white/12 shadow-[0_8px_22px_rgba(0,0,0,0.42)] flex items-center gap-0.5 backdrop-blur-xs"
              >
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={!canUndo}
                  aria-label="Undo"
                  title="Undo (Ctrl+Z)"
                  className="w-8 h-7 rounded-full inline-flex items-center justify-center hover:bg-white/12 disabled:opacity-35 transition-colors"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <div className="w-px h-4 bg-white/12" />
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={!canRedo}
                  aria-label="Redo"
                  title="Redo (Ctrl+Y)"
                  className="w-8 h-7 rounded-full inline-flex items-center justify-center hover:bg-white/12 disabled:opacity-35 transition-colors"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Optional Pinned JEE Mains Mini Timer & Score HUD */}
            {!focusMode && jeePinnedHudOpen && (
              <div
                data-testid="jee-pinned-hud"
                className="absolute top-3 right-3 z-30 h-9 px-2 rounded-full bg-[#1D212B]/94 text-slate-100 border border-white/12 shadow-[0_10px_26px_rgba(0,0,0,0.45)] flex items-center gap-1.5 backdrop-blur-xs"
              >
                <button
                  type="button"
                  onClick={() => setJeeModalOpen(true)}
                  title="Open JEE Mains Study Suite"
                  className="h-6 px-2 rounded-full bg-[#2563EB]/25 hover:bg-[#2563EB]/40 text-blue-200 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span className="font-mono tabular-nums">{formatExamClock(jeeTimerSeconds)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setJeeTimerRunning((v) => !v)}
                  aria-label={jeeTimerRunning ? 'Pause exam timer' : 'Start exam timer'}
                  className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/12 transition-colors"
                >
                  {jeeTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>

                <div className="w-px h-4 bg-white/12" />

                <span
                  data-testid="jee-pinned-score"
                  className="px-1 text-xs font-mono font-semibold tabular-nums text-emerald-300 whitespace-nowrap"
                >
                  {jeeScoreMetrics.marks} pts
                </span>

                <button
                  type="button"
                  onClick={() => handleRecordJeeScore('correct')}
                  aria-label="Add +4 correct mark"
                  title="Log +4 Correct"
                  className="h-6 px-1.5 rounded-full bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-semibold inline-flex items-center"
                >
                  <Plus className="w-3 h-3" />4
                </button>
                <button
                  type="button"
                  onClick={() => handleRecordJeeScore('wrong')}
                  aria-label="Subtract -1 wrong mark"
                  title="Log -1 Wrong"
                  className="h-6 px-1.5 rounded-full bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-semibold inline-flex items-center"
                >
                  <Minus className="w-3 h-3" />1
                </button>

                <button
                  type="button"
                  onClick={() => setJeePinnedHudOpen(false)}
                  aria-label="Hide pinned JEE bar"
                  className="w-6 h-6 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Presentation / Focus Mode Floating Bar */}
            {focusMode && focusedDoc && focusedPage && (
              <div
                data-testid="focus-mode-bar"
                className="absolute bottom-5 left-1/2 -translate-x-1/2 z-40 h-10 px-2 rounded-full bg-[#1E1F23]/92 text-slate-100 border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.55)] flex items-center gap-1 backdrop-blur-xs"
              >
                <button
                  type="button"
                  disabled={focusedPageIndex === 0}
                  onClick={() => handleStepPage(-1)}
                  aria-label="Previous page"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-white/12 disabled:opacity-30 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-medium tabular-nums text-slate-200 whitespace-nowrap">
                  Page {focusedPageIndex + 1} of {focusedTotalPages}
                </span>
                <button
                  type="button"
                  disabled={focusedPageIndex >= focusedTotalPages - 1}
                  onClick={() => handleStepPage(1)}
                  aria-label="Next page"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center hover:bg-white/12 disabled:opacity-30 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="w-px h-5 bg-white/15 mx-1" />
                <button
                  type="button"
                  onClick={() =>
                    handleSelectTool(activeTool === 'laser' ? 'pen' : 'laser')
                  }
                  aria-label="Toggle laser pointer"
                  aria-pressed={activeTool === 'laser'}
                  className={`h-7 px-2.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    activeTool === 'laser'
                      ? 'bg-red-500 text-white'
                      : 'hover:bg-white/12 text-slate-200'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Laser</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFocusMode(false)}
                  aria-label="Exit focus mode"
                  className="h-7 px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Exit Focus</span>
                </button>
              </div>
            )}

            {/* Floating Bottom-Left Page Indicator ("1 of 2") & Zoom Popover */}
            {!focusMode && focusedDoc && focusedPage && (
              <div
                style={{ left: `${sidebarOpen ? 204 : 14}px` }}
                className="absolute bottom-4 z-30"
              >
                {pageJumpOpen && (
                  <div
                    role="dialog"
                    aria-label="Page jump and zoom controls"
                    onClick={(e) => e.stopPropagation()}
                    className="mb-2 w-60 rounded-2xl bg-[#252528] text-slate-100 border border-white/12 shadow-[0_18px_40px_rgba(0,0,0,0.58)] p-3 space-y-3"
                  >
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const num = Math.max(
                          1,
                          Math.min(focusedTotalPages, parseInt(pageJumpInput, 10) || focusedPageIndex + 1)
                        );
                        const target = focusedDoc.pages[num - 1];
                        if (target) {
                          handleJumpToPage(target.id);
                          setPageJumpOpen(false);
                        }
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <span className="text-[11px] text-slate-400">Page</span>
                      <input
                        type="number"
                        min={1}
                        max={focusedTotalPages}
                        value={pageJumpInput}
                        onChange={(e) => setPageJumpInput(e.target.value)}
                        aria-label="Jump to page number"
                        className="w-16 h-7 px-2 rounded-lg bg-white/10 border border-white/15 text-xs text-white tabular-nums outline-none"
                      />
                      <span className="text-[11px] text-slate-400 flex-1">/ {focusedTotalPages}</span>
                      <button
                        type="submit"
                        className="h-7 px-2.5 rounded-lg bg-[#0A84FF] hover:bg-[#0071E3] text-xs font-semibold text-white"
                      >
                        Go
                      </button>
                    </form>

                    <div className="border-t border-white/10 pt-2.5 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span>Zoom</span>
                        <span className="font-mono tabular-nums text-blue-300">
                          {Math.round(focusedZoom * 100)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => animateZoomTo(focusedZoom - 0.15)}
                          aria-label="Zoom out"
                          className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/18 inline-flex items-center justify-center transition-colors"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <input
                          type="range"
                          min={0.25}
                          max={3}
                          step={0.05}
                          value={Math.min(3, Math.max(0.25, focusedZoom))}
                          onChange={(e) => handleZoomChange(Number(e.target.value))}
                          aria-label="Zoom slider"
                          className="flex-1 accent-[#0A84FF]"
                        />
                        <button
                          type="button"
                          onClick={() => animateZoomTo(focusedZoom + 0.15)}
                          aria-label="Zoom in"
                          className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/18 inline-flex items-center justify-center transition-colors"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { label: '75%', value: 0.75 },
                          { label: 'Fit', value: 0.92 },
                          { label: '150%', value: 1.5 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => animateZoomTo(preset.value)}
                            className="py-1 rounded-md bg-white/8 hover:bg-white/16 text-[11px] font-medium transition-colors"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <div className="h-8 px-1 rounded-full bg-[#242426]/92 text-slate-200 border border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.4)] flex items-center gap-0.5 backdrop-blur-xs">
                    <button
                      type="button"
                      disabled={focusedPageIndex === 0}
                      onClick={() => handleStepPage(-1)}
                      aria-label="Previous page"
                      title="Previous page (PageUp)"
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/12 disabled:opacity-30 transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid="page-indicator-pill"
                      onClick={() => {
                        setPageJumpInput(String(focusedPageIndex + 1));
                        setPageJumpOpen((v) => !v);
                      }}
                      aria-label="Current page indicator and zoom"
                      className="h-6 px-2 rounded-full hover:bg-white/10 text-xs font-medium tabular-nums transition-colors whitespace-nowrap"
                    >
                      {focusedPageIndex + 1} of {focusedTotalPages}
                    </button>
                    <button
                      type="button"
                      disabled={focusedPageIndex >= focusedTotalPages - 1}
                      onClick={() => handleStepPage(1)}
                      aria-label="Next page"
                      title="Next page (PageDown)"
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/12 disabled:opacity-30 transition-colors"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Direct 1-Click Zoom Out / Reset / Zoom In Controls */}
                  <div
                    data-testid="quick-zoom-hud"
                    className="h-8 px-1 rounded-full bg-[#242426]/92 text-slate-200 border border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.4)] flex items-center gap-0.5 backdrop-blur-xs"
                  >
                    <button
                      type="button"
                      data-testid="quick-zoom-out-btn"
                      onClick={() => animateZoomTo(stepZoomLevel(focusedZoom, -1))}
                      aria-label="Zoom out"
                      title="Zoom out (Ctrl + Mouse Wheel Down)"
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/12 transition-colors"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid="quick-zoom-pct"
                      onClick={() => {
                        setPageJumpInput(String(focusedPageIndex + 1));
                        setPageJumpOpen((v) => !v);
                      }}
                      aria-label="Current zoom percentage"
                      title="Click for zoom presets & page jump"
                      className="h-6 px-1.5 rounded-full hover:bg-white/10 text-xs font-mono font-medium tabular-nums transition-colors whitespace-nowrap"
                    >
                      {Math.round(focusedZoom * 100)}%
                    </button>
                    <button
                      type="button"
                      data-testid="quick-zoom-in-btn"
                      onClick={() => animateZoomTo(stepZoomLevel(focusedZoom, 1))}
                      aria-label="Zoom in"
                      title="Zoom in (Ctrl + Mouse Wheel Up)"
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/12 transition-colors"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Movable Contextual Tool Dock */}
            {!focusMode && focusedDoc && focusedPage && (
              <FloatingToolDock
                workspaceRef={workspaceRef}
                sidebarOpen={sidebarOpen}
                position={toolDock}
                activeTool={activeTool}
                activeShapeKind={activeShapeKind}
                shapeFilled={shapeFilled}
                holdToShape={holdToShape}
                eraserMode={eraserMode}
                eraserAutoDeselect={eraserAutoDeselect}
                activeStickyColor={activeStickyColor}
                activeTapeColor={activeTapeColor}
                neatWritingMode={neatWritingMode}
                handwritingFont={handwritingFont}
                isConvertingHandwriting={isConvertingHandwriting}
                penColor={penColor}
                strokeWidth={strokeWidth}
                highlighterWidth={highlighterWidth}
                eraserRadius={eraserRadius}
                hasContentOnPage={
                  focusedPage.strokes.length > 0 ||
                  focusedPage.shapes.length > 0 ||
                  focusedPage.texts.length > 0 ||
                  focusedPage.images.length > 0 ||
                  (focusedPage.stickyNotes?.length ?? 0) > 0 ||
                  (focusedPage.stickers?.length ?? 0) > 0 ||
                  (focusedPage.studyTapes?.length ?? 0) > 0
                }
                hasStudyTapesOnPage={(focusedPage.studyTapes?.length ?? 0) > 0}
                onPositionChange={setToolDock}
                onSelectTool={handleSelectTool}
                onSelectShapeKind={setActiveShapeKind}
                onToggleShapeFilled={() => setShapeFilled((v) => !v)}
                onToggleHoldToShape={handleToggleHoldToShape}
                onChangeEraserMode={setEraserMode}
                onToggleEraserAutoDeselect={() => setEraserAutoDeselect((v) => !v)}
                onSelectStickyColor={setActiveStickyColor}
                onCreateQuickStickyNote={handleCreateQuickStickyNote}
                onSelectTapeColor={setActiveTapeColor}
                onToggleAllStudyTapes={handleToggleAllStudyTapes}
                onToggleWriteToFont={handleToggleWriteToFont}
                onChangeHandwritingFont={setHandwritingFont}
                onSelectColor={setPenColor}
                onSelectWidth={setStrokeWidth}
                onSelectHighlighterWidth={setHighlighterWidth}
                onSelectEraserRadius={setEraserRadius}
                onClearPage={handleClearActivePage}
              />
            )}

            {/* Precision Straightedge Ruler Overlay */}
            {!focusMode && (
              <PrecisionRulerOverlay
                workspaceRef={workspaceRef}
                ruler={rulerState}
                onChange={setRulerState}
                onClose={() => setRulerState((prev) => ({ ...prev, open: false }))}
              />
            )}

            {/* Search Popover targeting focused document */}
            {searchOpen && focusedDoc && (
              <SearchPanel
                notebook={focusedDoc}
                pdfBytesMap={pdfBytesMap}
                onJumpToPage={handleJumpToPage}
                onClose={() => setSearchOpen(false)}
              />
            )}

            <div
              ref={splitContainerRef}
              className={`flex-1 flex min-w-0 min-h-0 relative ${
                isResizingSplit ? 'select-none' : ''
              }`}
            >
              {splitEnabled && (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.stopPropagation();
                    void handleDropPdf(e, 'split');
                  }}
                  style={{ width: `${splitRatio * 100}%` }}
                  className={`h-full min-w-0 shrink-0 ${
                    splitPdfSide === 'left' ? 'order-1' : 'order-3'
                  }`}
                >
                  <SplitPdfPane
                    theme={theme}
                    pdfSide={splitPdfSide}
                    openPdfDocs={openSplitPdfDocs}
                    allPdfDocs={allPdfDocs}
                    activePdfId={activeSplitPdfId}
                    activeSplitPageId={activeSplitPageId}
                    isFocused={isSplitPaneFocused}
                    zoom={splitZoom}
                    scrollDirection={scrollDirection}
                    activeTool={activeTool}
                    activeShapeKind={activeShapeKind}
                    shapeFilled={shapeFilled}
                    eraserMode={eraserMode}
                    eraserAutoDeselect={eraserAutoDeselect}
                    laserMode={laserMode}
                    activeStickyColor={activeStickyColor}
                    activeTapeColor={activeTapeColor}
                    penColor={penColor}
                    strokeWidth={strokeWidth}
                    highlighterWidth={highlighterWidth}
                    eraserRadius={eraserRadius}
                    smoothingLevel={smoothingLevel}
                    holdToShape={holdToShape}
                    scratchOutToErase={scratchOutToErase}
                    neatWritingMode={neatWritingMode}
                    handwritingFont={handwritingFont}
                    alignObjects={alignObjects}
                    rulerState={rulerState}
                    workspaceRef={workspaceRef}
                    pdfBytesMap={pdfBytesMap}
                    selection={selection}
                    scrollContainerRef={splitScrollRef}
                    onFocusPane={() => setFocusedPane('split')}
                    onSelectPdf={handleSelectSplitPdf}
                    onClosePdf={handleCloseSplitPdf}
                    onAddExistingPdf={handleAddExistingSplitPdf}
                    onUploadPdfs={() => splitPdfInputRef.current?.click()}
                    onLoadSamplePdf={() => void handleLoadSamplePdf('split')}
                    onSwapSide={() => setSplitPdfSide((s) => (s === 'left' ? 'right' : 'left'))}
                    onCloseSplit={() => {
                      setSplitEnabled(false);
                      setFocusedPane('primary');
                    }}
                    onFocusPage={setActiveSplitPageId}
                    onUpdatePage={handleUpdateSplitPage}
                    onSetSelection={setSelection}
                    onConvertStrokesToFont={handleConvertStrokesToFont}
                    onAutoDeselectEraser={handleAutoDeselectEraser}
                  />
                </div>
              )}

              {splitEnabled && (
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Resize split screen divider"
                  aria-valuenow={Math.round(splitRatio * 100)}
                  data-testid="split-resizer"
                  onPointerDown={handleSplitDividerPointerDown}
                  onDoubleClick={() => setSplitRatio(DEFAULT_SPLIT_RATIO)}
                  title="Drag to resize reading vs writing area (double-click to reset 50/50)"
                  className={`order-2 w-2.5 shrink-0 cursor-col-resize touch-none flex items-center justify-center transition-colors z-20 ${
                    isResizingSplit
                      ? 'bg-blue-500'
                      : isNavy
                        ? 'bg-[#0F1B33] hover:bg-blue-500/70 border-x border-white/10'
                        : 'bg-slate-300 hover:bg-blue-400 border-x border-slate-400/50'
                  }`}
                >
                  <div
                    className={`w-0.5 h-10 rounded-full ${
                      isResizingSplit ? 'bg-white' : 'bg-white/60'
                    }`}
                  />
                </div>
              )}

              {/* Primary Writing Pane */}
              <div
                ref={writingPaneRef}
                data-testid="writing-pane"
                data-focused={!isSplitPaneFocused ? 'true' : 'false'}
                onPointerDownCapture={() => setFocusedPane('primary')}
                className={`relative flex-1 min-w-0 h-full flex overflow-hidden border-t-2 transition-colors ${
                  splitEnabled && !isSplitPaneFocused ? 'border-blue-400' : 'border-transparent'
                } ${splitEnabled && splitPdfSide === 'right' ? 'order-1' : 'order-3'}`}
              >
                <main
                  ref={deskScrollRef}
                  onPointerDown={handleDeskPointerDown}
                  onPointerMove={handleDeskPointerMove}
                  onPointerUp={handleDeskPointerUp}
                  onPointerCancel={handleDeskPointerUp}
                  onDoubleClick={(e) => {
                    if (activeTool === 'pan' && e.target === deskScrollRef.current) {
                      animateZoomTo(Math.abs(zoom - 0.92) < 0.05 ? 1.25 : 0.92);
                    }
                  }}
                  onScroll={() => {
                    if (!activeNotebook || !deskScrollRef.current) return;
                    const container = deskScrollRef.current;
                    const midY = container.getBoundingClientRect().top + container.clientHeight * 0.45;
                    let closestId: string | null = null;
                    let closestDist = Infinity;
                    for (const p of activeNotebook.pages) {
                      const el = document.getElementById(`page-container-${p.id}`);
                      if (!el) continue;
                      const rect = el.getBoundingClientRect();
                      const centerY = rect.top + rect.height / 2;
                      const dist = Math.abs(centerY - midY);
                      if (dist < closestDist) {
                        closestDist = dist;
                        closestId = p.id;
                      }
                    }
                    if (closestId && closestId !== activePageId) {
                      setActivePageId(closestId);
                    }
                  }}
                  className={`flex-1 relative overflow-auto workspace-scroll ${
                    activeTool === 'pan' || isSpaceHeld
                      ? isPanDragging
                        ? 'cursor-grabbing select-none'
                        : 'cursor-grab'
                      : ''
                  }`}
                >
                  {/* Document Pages Stack */}
                  <div
                    data-testid="pages-scroll-container"
                    data-scroll-direction={scrollDirection}
                    className={`min-h-full py-4 sm:py-6 px-3 sm:px-6 flex gap-6 ${
                      scrollDirection === 'horizontal'
                        ? 'flex-row items-start w-max min-w-full'
                        : 'flex-col items-center'
                    }`}
                  >
                    {activeNotebook?.pages.map((page, idx) => (
                      <NotePageCanvas
                        key={page.id}
                        page={page}
                        pageNumber={idx + 1}
                        notebookTitle={activeNotebook.title}
                        zoom={zoom}
                        activeTool={activeTool}
                        activeShapeKind={activeShapeKind}
                        shapeFilled={shapeFilled}
                        eraserMode={eraserMode}
                        eraserAutoDeselect={eraserAutoDeselect}
                        laserMode={laserMode}
                        activeStickyColor={activeStickyColor}
                        activeTapeColor={activeTapeColor}
                        penColor={penColor}
                        strokeWidth={strokeWidth}
                        highlighterWidth={highlighterWidth}
                        eraserRadius={eraserRadius}
                        smoothingLevel={smoothingLevel}
                        holdToShape={holdToShape}
                        scratchOutToErase={scratchOutToErase}
                        neatWritingMode={neatWritingMode}
                        handwritingFont={handwritingFont}
                        alignObjects={alignObjects}
                        rulerState={rulerState}
                        workspaceRef={workspaceRef}
                        pdfBytes={page.pdfSourceId ? pdfBytesMap.get(page.pdfSourceId) ?? null : null}
                        selection={selection && selection.pageId === page.id ? selection : null}
                        isActivePage={page.id === activePage?.id}
                        onFocusPage={(pid) => {
                          setFocusedPane('primary');
                          setActivePageId(pid);
                        }}
                        onUpdatePage={handleUpdatePrimaryPage}
                        onSetSelection={setSelection}
                        onConvertStrokesToFont={handleConvertStrokesToFont}
                        onAutoDeselectEraser={handleAutoDeselectEraser}
                      />
                    ))}

                    {/* Quick Add Page Button Below Last Sheet */}
                    {activeNotebook && (
                      <button
                        type="button"
                        onClick={() => {
                          setFocusedPane('primary');
                          const docId = activeNotebook.id;
                          const insertAt = activeNotebook.pages.length;
                          const newPage = createBlankPage(
                            activeNotebook.defaultPaperStyle === 'blank' && activeNotebook.pdfSourceId
                              ? theme === 'navy'
                                ? 'cream-grid'
                                : 'dot'
                              : activeNotebook.defaultPaperStyle,
                            activeNotebook.defaultPaperTone
                          );
                          setUndoStacks((prev) => ({
                            ...prev,
                            [docId]: [
                              ...(prev[docId] ?? []).slice(-(MAX_HISTORY - 1)),
                              structuredClone(activeNotebook.pages),
                            ],
                          }));
                          setNotebooks((prevList) =>
                            prevList.map((nb) => {
                              if (nb.id !== docId) return nb;
                              const nextPages = [...nb.pages];
                              nextPages.splice(insertAt, 0, newPage);
                              const updated = { ...nb, updatedAt: Date.now(), pages: nextPages };
                              schedulePersistNotebook(updated);
                              return updated;
                            })
                          );
                          setActivePageId(newPage.id);
                        }}
                        className={`mb-8 px-4 py-2 rounded-lg text-xs font-medium border shrink-0 transition-colors ${
                          isNavy
                            ? 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/15'
                            : 'bg-white/80 hover:bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        + Add Note Page
                      </button>
                    )}
                  </div>
                </main>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Cover & Paper Template Picker Modal (shared between Library and Editor) */}
      <TemplatePickerModal
        open={templateModalState.open}
        mode={templateModalState.mode}
        initialTab={templateModalState.initialTab}
        initialTitle={
          templateModalState.mode === 'edit-cover'
            ? modalTargetNotebook?.title ?? ''
            : templateModalState.mode === 'change-page'
              ? focusedDoc?.title ?? ''
              : `Untitled Notebook ${notebooks.filter((n) => !n.pdfSourceId && !n.trashedAt).length + 1}`
        }
        initialPaperStyle={
          templateModalState.mode === 'change-page' && focusedPage && !focusedPage.isCover
            ? focusedPage.paperStyle
            : modalTargetNotebook?.defaultPaperStyle ?? (theme === 'navy' ? 'cream-grid' : 'dot')
        }
        initialPaperTone={
          templateModalState.mode === 'change-page' && focusedPage && !focusedPage.isCover
            ? focusedPage.paperTone
            : modalTargetNotebook?.defaultPaperTone
        }
        initialOrientation={
          templateModalState.mode === 'change-page' ? modalOrientation : 'portrait'
        }
        initialCoverColor={
          (templateModalState.mode === 'change-page' && focusedPage?.coverColor) ||
          modalTargetNotebook?.coverColor ||
          JOURNAL_COVER_COLORS[0]
        }
        initialCoverStyle={
          (templateModalState.mode === 'change-page' && focusedPage?.coverStyle) ||
          modalTargetNotebook?.coverStyle ||
          'classic-spine'
        }
        onClose={() => setTemplateModalState((prev) => ({ ...prev, open: false }))}
        onApply={(cfg) => void handleApplyTemplateModal(cfg)}
      />

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <JeeMainsModal
        open={jeeModalOpen}
        theme={theme}
        timerRunning={jeeTimerRunning}
        timerSeconds={jeeTimerSeconds}
        timerPresetId={jeePresetId}
        score={jeeScore}
        pinnedHudOpen={jeePinnedHudOpen}
        omrAnswers={jeeOmrAnswers}
        onClose={() => setJeeModalOpen(false)}
        onSelectPreset={handleSelectJeePreset}
        onToggleTimer={() => setJeeTimerRunning((v) => !v)}
        onResetTimer={handleResetJeeTimer}
        onRecordScore={handleRecordJeeScore}
        onTogglePinnedHud={() => setJeePinnedHudOpen((v) => !v)}
        onStampFormulaCard={handleStampFormulaCard}
        onStampTagNote={handleStampJeeTagNote}
        onSetOmrAnswer={handleSetOmrAnswer}
        onResetOmr={handleResetOmr}
      />

      <OfflineIndicator />
    </div>
  );
}
