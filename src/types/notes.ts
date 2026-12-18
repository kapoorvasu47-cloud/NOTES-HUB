export type ToolType =
  | 'lasso'
  | 'pen'
  | 'fountain'
  | 'highlighter'
  | 'eraser'
  | 'shape'
  | 'text'
  | 'sticker'
  | 'sticky-note'
  | 'image'
  | 'laser'
  | 'pan';

export type LaserMode = 'dot' | 'line';
export type EraserMode = 'stroke' | 'precision';

export type ShapeKind =
  | 'rectangle'
  | 'rounded-rect'
  | 'ellipse'
  | 'triangle'
  | 'right-triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'heart'
  | 'callout'
  | 'line'
  | 'dashed-line'
  | 'arrow'
  | 'double-arrow'
  | 'axes';

export type HandwritingFontId = 'kalam' | 'caveat' | 'patrick' | 'architects' | 'sans';

export type NeatWritingMode = 'off' | 'ink' | 'font';

export type PaperTone = 'yellow' | 'white' | 'dark';
export type PageOrientation = 'portrait' | 'landscape';

export type PaperStyle =
  | 'dot'
  | 'cream-grid'
  | 'white-grid'
  | 'ruled'
  | 'ruled-narrow'
  | 'blank'
  | 'cornell'
  | 'legal'
  | 'single-column'
  | 'weekly-planner'
  | 'daily-journal'
  | 'isometric'
  | 'music-staff'
  | 'checklist';

export type CoverStyle =
  | 'classic-spine'
  | 'linen-band'
  | 'leather-framed'
  | 'academic-grid'
  | 'minimal-editorial'
  | 'botanical-duo'
  | 'midnight-foil'
  | 'kraft-field';

export type WorkspaceTheme = 'navy' | 'light';

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface InkStroke {
  id: string;
  tool: 'pen' | 'fountain' | 'highlighter';
  color: string;
  width: number;
  opacity: number;
  points: StrokePoint[];
}

export interface ShapeItem {
  id: string;
  kind: ShapeKind;
  color: string;
  width: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  filled?: boolean;
}

export interface TextItem {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
  fontFamily?: HandwritingFontId;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  list?: boolean;
}

export interface ImageItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
}

export interface StickyNoteItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  text: string;
  textColor?: string;
  fontSize: number;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  list?: boolean;
}

export interface StickerItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  stickerId: string;
  label?: string;
  color?: string;
}

export interface PageData {
  id: string;
  width: number;
  height: number;
  paperStyle: PaperStyle;
  paperTone?: PaperTone;
  isCover?: boolean;
  coverTitle?: string;
  coverColor?: string;
  coverStyle?: CoverStyle;
  pdfSourceId?: string;
  pdfPageIndex?: number; // 1-based page index in PDF
  bookmarked?: boolean;
  outlineTitle?: string;
  strokes: InkStroke[];
  shapes: ShapeItem[];
  texts: TextItem[];
  images: ImageItem[];
  stickyNotes?: StickyNoteItem[];
  stickers?: StickerItem[];
}

export interface FolderItem {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  createdAt: number;
}

export interface NotebookDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  defaultPaperStyle: PaperStyle;
  defaultPaperTone?: PaperTone;
  folderId: string | null;
  coverColor?: string;
  coverStyle?: CoverStyle;
  favorite?: boolean;
  trashedAt?: number | null;
  pdfSourceId?: string;
  pdfFileName?: string;
  pages: PageData[];
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SelectionState {
  pageId: string;
  strokeIds: string[];
  shapeIds: string[];
  textIds: string[];
  imageIds: string[];
  stickyNoteIds?: string[];
  stickerIds?: string[];
  bounds: BoundingBox;
}

export interface SearchMatch {
  pageId: string;
  pageNumber: number;
  source: 'pdf' | 'note';
  snippet: string;
}

export type HistorySnapshot = PageData[];
