import type { FolderItem, NotebookDocument } from '../types/notes';

export interface WorkspaceBackupPayload {
  version: 1;
  app: 'NoteInk Studio';
  exportedAt: number;
  folders: FolderItem[];
  notebooks: NotebookDocument[];
  pdfs: Record<string, string>;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function serializeWorkspaceBackup(
  notebooks: NotebookDocument[],
  folders: FolderItem[],
  pdfBytesMap: Map<string, Uint8Array>
): string {
  const pdfs: Record<string, string> = {};
  for (const [id, bytes] of pdfBytesMap.entries()) {
    pdfs[id] = uint8ArrayToBase64(bytes);
  }
  const payload: WorkspaceBackupPayload = {
    version: 1,
    app: 'NoteInk Studio',
    exportedAt: Date.now(),
    folders,
    notebooks,
    pdfs,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseWorkspaceBackup(rawJson: string): {
  folders: FolderItem[];
  notebooks: NotebookDocument[];
  pdfs: Array<{ id: string; bytes: Uint8Array }>;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Backup file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid NoteInk backup format.');
  }

  const record = parsed as Partial<WorkspaceBackupPayload>;
  if (!Array.isArray(record.notebooks) || !Array.isArray(record.folders)) {
    throw new Error('Backup file is missing notebooks or folders.');
  }

  const validFolders = record.folders.filter(
    (f): f is FolderItem =>
      Boolean(f && typeof f === 'object' && typeof f.id === 'string' && typeof f.name === 'string')
  );

  const validNotebooks = record.notebooks
    .filter(
      (n): n is NotebookDocument =>
        Boolean(
          n &&
            typeof n === 'object' &&
            typeof n.id === 'string' &&
            typeof n.title === 'string' &&
            Array.isArray(n.pages)
        )
    )
    .map((n) => ({
      ...n,
      folderId: n.folderId ?? null,
      favorite: Boolean(n.favorite),
      trashedAt: n.trashedAt ?? null,
      pages: n.pages.map((p) => ({
        ...p,
        strokes: Array.isArray(p.strokes) ? p.strokes : [],
        shapes: Array.isArray(p.shapes) ? p.shapes : [],
        texts: Array.isArray(p.texts) ? p.texts : [],
        images: Array.isArray(p.images) ? p.images : [],
        stickyNotes: Array.isArray(p.stickyNotes) ? p.stickyNotes : [],
        stickers: Array.isArray(p.stickers) ? p.stickers : [],
        studyTapes: Array.isArray(p.studyTapes) ? p.studyTapes : [],
      })),
    }));

  const pdfs: Array<{ id: string; bytes: Uint8Array }> = [];
  if (record.pdfs && typeof record.pdfs === 'object') {
    for (const [id, b64] of Object.entries(record.pdfs)) {
      if (typeof b64 === 'string' && b64.length > 0) {
        try {
          pdfs.push({ id, bytes: base64ToUint8Array(b64) });
        } catch {
          // Ignore malformed PDF entry
        }
      }
    }
  }

  return {
    folders: validFolders,
    notebooks: validNotebooks,
    pdfs,
  };
}
