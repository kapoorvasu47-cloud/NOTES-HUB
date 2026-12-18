import type {
  CoverStyle,
  FolderItem,
  HandwritingFontId,
  NeatWritingMode,
  NotebookAudioClip,
  NotebookDocument,
  PageData,
  PageOrientation,
  PaperStyle,
  PaperTone,
  WorkspaceTheme,
} from '../types/notes';
import type { StoredAudioClipRecord } from './audioStorage';
import { createId, createSamplePdfBytes } from './inkGeometry';
import { getPaperDimensions, resolvePaperTone } from './templates';

const DB_NAME = 'noteink_studio_db';
const DB_VERSION = 3;
const STORE_NOTEBOOKS = 'notebooks';
const STORE_PDFS = 'pdfs';
const STORE_FOLDERS = 'folders';
const STORE_AUDIO = 'audio_clips';

const WORKSPACE_PREFS_KEY = 'noteink_workspace_prefs_v1';

import type { ToolDockPosition } from './toolDock';
import type { SplitPdfSide } from './splitWorkspace';

export interface WorkspacePrefs {
  theme: WorkspaceTheme;
  openTabIds: string[];
  activeTabId: string;
  activeFolderId?: string | null;
  toolDock?: ToolDockPosition;
  scrollDirection?: 'vertical' | 'horizontal';
  alignObjects?: boolean;
  smoothingStrength?: number;
  neatWritingMode?: NeatWritingMode;
  handwritingFont?: HandwritingFontId;
  scratchOutToErase?: boolean;
  splitEnabled?: boolean;
  splitRatio?: number;
  splitPdfSide?: SplitPdfSide;
  splitPdfIds?: string[];
  activeSplitPdfId?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NOTEBOOKS)) {
        db.createObjectStore(STORE_NOTEBOOKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PDFS)) {
        db.createObjectStore(STORE_PDFS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizePageDefaults(page: PageData): PageData {
  return {
    ...page,
    strokes: page.strokes ?? [],
    shapes: page.shapes ?? [],
    texts: page.texts ?? [],
    images: page.images ?? [],
    stickyNotes: page.stickyNotes ?? [],
    stickers: page.stickers ?? [],
    studyTapes: page.studyTapes ?? [],
  };
}

export async function listNotebooks(): Promise<NotebookDocument[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NOTEBOOKS, 'readonly');
    const store = tx.objectStore(STORE_NOTEBOOKS);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = ((req.result as NotebookDocument[]) || []).map((n) => ({
        ...n,
        folderId: n.folderId ?? null,
        favorite: Boolean(n.favorite),
        trashedAt: n.trashedAt ?? null,
        pages: (n.pages ?? []).map(normalizePageDefaults),
      }));
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveNotebook(doc: NotebookDocument): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NOTEBOOKS, 'readwrite');
    const store = tx.objectStore(STORE_NOTEBOOKS);
    store.put(doc);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteNotebook(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NOTEBOOKS, 'readwrite');
    const store = tx.objectStore(STORE_NOTEBOOKS);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listFolders(): Promise<FolderItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FOLDERS, 'readonly');
    const store = tx.objectStore(STORE_FOLDERS);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as FolderItem[]) || [];
      items.sort((a, b) => a.createdAt - b.createdAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveFolder(folder: FolderItem): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FOLDERS, 'readwrite');
    const store = tx.objectStore(STORE_FOLDERS);
    store.put(folder);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteFolderRecord(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FOLDERS, 'readwrite');
    const store = tx.objectStore(STORE_FOLDERS);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function savePdfBytes(id: string, bytes: Uint8Array): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PDFS, 'readwrite');
    const store = tx.objectStore(STORE_PDFS);
    store.put({ id, bytes });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPdfBytes(id: string): Promise<Uint8Array | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PDFS, 'readonly');
    const store = tx.objectStore(STORE_PDFS);
    const req = store.get(id);
    req.onsuccess = () => {
      const record = req.result as { id: string; bytes: Uint8Array | ArrayBuffer } | undefined;
      if (!record) {
        resolve(null);
        return;
      }
      if (record.bytes instanceof Uint8Array) {
        resolve(record.bytes);
      } else {
        resolve(new Uint8Array(record.bytes));
      }
    };
    req.onerror = () => reject(req.error);
  });
}

export async function listAudioClipsForNotebook(
  notebookId: string
): Promise<StoredAudioClipRecord[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readonly');
    const store = tx.objectStore(STORE_AUDIO);
    const req = store.getAll();
    req.onsuccess = () => {
      const all = (req.result as Array<{ id: string; clip: NotebookAudioClip; blob: Blob }>) || [];
      const matching = all
        .filter((r) => r.clip?.notebookId === notebookId)
        .map((r) => ({ clip: r.clip, blob: r.blob }))
        .sort((a, b) => b.clip.createdAt - a.clip.createdAt);
      resolve(matching);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioClipRecord(record: StoredAudioClipRecord): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    const store = tx.objectStore(STORE_AUDIO);
    store.put({ id: record.clip.id, clip: record.clip, blob: record.blob });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteAudioClipRecord(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    const store = tx.objectStore(STORE_AUDIO);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function loadWorkspacePrefs(): WorkspacePrefs | null {
  try {
    const raw = localStorage.getItem(WORKSPACE_PREFS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WorkspacePrefs;
  } catch {
    return null;
  }
}

export function saveWorkspacePrefs(prefs: WorkspacePrefs): void {
  try {
    localStorage.setItem(WORKSPACE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors for prefs
  }
}

export function createBlankPage(
  paperStyle: PaperStyle = 'cream-grid',
  paperTone?: PaperTone,
  orientation: PageOrientation = 'portrait'
): PageData {
  const { width, height } = getPaperDimensions(orientation);
  return {
    id: createId('page'),
    width,
    height,
    paperStyle,
    paperTone: resolvePaperTone(paperStyle, paperTone),
    strokes: [],
    shapes: [],
    texts: [],
    images: [],
    stickyNotes: [],
    stickers: [],
    studyTapes: [],
  };
}

export function createCoverPage(
  title: string,
  coverColor: string,
  coverStyle: CoverStyle = 'classic-spine',
  orientation: PageOrientation = 'portrait'
): PageData {
  const { width, height } = getPaperDimensions(orientation);
  return {
    id: createId('cover'),
    width,
    height,
    paperStyle: 'blank',
    isCover: true,
    coverTitle: title,
    coverColor,
    coverStyle,
    strokes: [],
    shapes: [],
    texts: [],
    images: [],
    stickyNotes: [],
    stickers: [],
    studyTapes: [],
  };
}

export const JOURNAL_COVER_COLORS = [
  '#B6A993', // Warm Sand
  '#1D396C', // Classic Navy
  '#2F5E4E', // Forest Green
  '#7C2D12', // Terracotta Leather
  '#4C1D95', // Deep Plum
  '#334155', // Slate Charcoal
];

export function createBlankNotebook(
  title = 'Untitled Notebook',
  paperStyle: PaperStyle = 'cream-grid',
  folderId: string | null = null,
  coverColor = JOURNAL_COVER_COLORS[0],
  coverStyle: CoverStyle = 'classic-spine',
  options?: {
    includeCoverPage?: boolean;
    paperTone?: PaperTone;
    orientation?: PageOrientation;
  }
): NotebookDocument {
  const now = Date.now();
  const includeCover = options?.includeCoverPage ?? true;
  const orientation = options?.orientation ?? 'portrait';
  const resolvedTone = resolvePaperTone(paperStyle, options?.paperTone);

  const pages: PageData[] = [];
  if (includeCover) {
    pages.push(createCoverPage(title, coverColor, coverStyle, orientation));
  }
  pages.push(createBlankPage(paperStyle, resolvedTone, orientation));

  return {
    id: createId('nb'),
    title,
    createdAt: now,
    updatedAt: now,
    defaultPaperStyle: paperStyle,
    defaultPaperTone: resolvedTone,
    folderId,
    coverColor,
    coverStyle,
    favorite: false,
    trashedAt: null,
    pages,
  };
}

export async function ensureSeedWorkspace(): Promise<{
  notebooks: NotebookDocument[];
  folders: FolderItem[];
  prefs: WorkspacePrefs;
}> {
  const [existingNotebooks, existingFolders] = await Promise.all([
    listNotebooks(),
    listFolders(),
  ]);
  const savedPrefs = loadWorkspacePrefs();

  if (existingNotebooks.length > 0) {
    let folders = existingFolders;
    if (folders.length === 0) {
      const fAcad: FolderItem = {
        id: 'folder_academics',
        name: 'Academics',
        parentId: null,
        color: '#2563EB',
        createdAt: Date.now() - 3000,
      };
      const fMath: FolderItem = {
        id: 'folder_math',
        name: 'Mathematics',
        parentId: fAcad.id,
        color: '#0284C7',
        createdAt: Date.now() - 2000,
      };
      const fQuick: FolderItem = {
        id: 'folder_quick',
        name: 'Quick Notes',
        parentId: null,
        color: '#16A34A',
        createdAt: Date.now() - 1000,
      };
      folders = [fAcad, fMath, fQuick];
      await Promise.all(folders.map((f) => saveFolder(f)));
    }

    const activeNotebooks = existingNotebooks.filter((n) => !n.trashedAt);
    const fallbackIds = activeNotebooks.length > 0 ? activeNotebooks : existingNotebooks;
    const existingIds = new Set(existingNotebooks.map((n) => n.id));
    const validOpenTabs = (savedPrefs?.openTabIds ?? []).filter((id) => existingIds.has(id));
    const openTabIds = validOpenTabs.length > 0 ? validOpenTabs : [fallbackIds[0].id];
    const activeTabId =
      savedPrefs?.activeTabId && existingIds.has(savedPrefs.activeTabId)
        ? savedPrefs.activeTabId
        : openTabIds[0];

    return {
      notebooks: existingNotebooks,
      folders,
      prefs: {
        theme: savedPrefs?.theme ?? 'navy',
        openTabIds,
        activeTabId,
        activeFolderId: savedPrefs?.activeFolderId ?? null,
        toolDock: savedPrefs?.toolDock,
        scrollDirection: savedPrefs?.scrollDirection ?? 'vertical',
        alignObjects: savedPrefs?.alignObjects ?? false,
        smoothingStrength:
          typeof savedPrefs?.smoothingStrength === 'number' ? savedPrefs.smoothingStrength : 300,
        neatWritingMode: savedPrefs?.neatWritingMode ?? 'ink',
        handwritingFont: savedPrefs?.handwritingFont ?? 'kalam',
        scratchOutToErase: savedPrefs?.scratchOutToErase ?? true,
        splitEnabled: savedPrefs?.splitEnabled ?? false,
        splitRatio: typeof savedPrefs?.splitRatio === 'number' ? savedPrefs.splitRatio : 0.5,
        splitPdfSide: savedPrefs?.splitPdfSide ?? 'left',
        splitPdfIds: (savedPrefs?.splitPdfIds ?? []).filter((id) => existingIds.has(id)),
        activeSplitPdfId:
          savedPrefs?.activeSplitPdfId && existingIds.has(savedPrefs.activeSplitPdfId)
            ? savedPrefs.activeSplitPdfId
            : '',
      },
    };
  }

  const fAcad: FolderItem = {
    id: 'folder_academics',
    name: 'Academics',
    parentId: null,
    color: '#2563EB',
    createdAt: Date.now() - 3000,
  };
  const fMath: FolderItem = {
    id: 'folder_math',
    name: 'Mathematics',
    parentId: fAcad.id,
    color: '#0284C7',
    createdAt: Date.now() - 2000,
  };
  const fQuick: FolderItem = {
    id: 'folder_quick',
    name: 'Quick Notes',
    parentId: null,
    color: '#16A34A',
    createdAt: Date.now() - 1000,
  };
  const seedFolders = [fAcad, fMath, fQuick];

  const defaultNotebook = createBlankNotebook(
    'Untitled Notebook',
    'cream-grid',
    fQuick.id,
    JOURNAL_COVER_COLORS[0],
    'classic-spine',
    { includeCoverPage: true, paperTone: 'yellow' }
  );

  const samplePdfId = createId('pdf');
  const samplePdfBytes = createSamplePdfBytes();
  await savePdfBytes(samplePdfId, samplePdfBytes);

  const samplePdfNotebook: NotebookDocument = {
    id: createId('nb'),
    title: 'Linear Algebra Study Guide.pdf',
    createdAt: Date.now() - 1000,
    updatedAt: Date.now() - 1000,
    defaultPaperStyle: 'blank',
    folderId: fMath.id,
    coverColor: JOURNAL_COVER_COLORS[5],
    favorite: false,
    trashedAt: null,
    pdfSourceId: samplePdfId,
    pdfFileName: 'Linear_Algebra_Study_Guide.pdf',
    pages: [
      {
        id: createId('page'),
        width: 816,
        height: 1056,
        paperStyle: 'blank',
        pdfSourceId: samplePdfId,
        pdfPageIndex: 1,
        strokes: [],
        shapes: [],
        texts: [],
        images: [],
        stickyNotes: [],
        stickers: [],
      },
      {
        id: createId('page'),
        width: 816,
        height: 1056,
        paperStyle: 'blank',
        pdfSourceId: samplePdfId,
        pdfPageIndex: 2,
        strokes: [],
        shapes: [],
        texts: [],
        images: [],
        stickyNotes: [],
        stickers: [],
      },
    ],
  };

  await Promise.all([
    ...seedFolders.map((f) => saveFolder(f)),
    saveNotebook(defaultNotebook),
    saveNotebook(samplePdfNotebook),
  ]);

  const prefs: WorkspacePrefs = {
    theme: 'navy',
    openTabIds: [defaultNotebook.id, samplePdfNotebook.id],
    activeTabId: defaultNotebook.id,
    activeFolderId: null,
    scrollDirection: 'vertical',
    alignObjects: false,
    smoothingStrength: 300,
    neatWritingMode: 'ink',
    handwritingFont: 'kalam',
    scratchOutToErase: true,
  };
  saveWorkspacePrefs(prefs);

  return {
    notebooks: [defaultNotebook, samplePdfNotebook],
    folders: seedFolders,
    prefs,
  };
}
