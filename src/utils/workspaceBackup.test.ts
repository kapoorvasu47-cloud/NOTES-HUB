import test from 'node:test';
import assert from 'node:assert/strict';
import type { FolderItem, NotebookDocument } from '../types/notes';
import {
  base64ToUint8Array,
  parseWorkspaceBackup,
  serializeWorkspaceBackup,
  uint8ArrayToBase64,
} from './workspaceBackup';

test('uint8ArrayToBase64 and base64ToUint8Array round-trip binary bytes', () => {
  const sample = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52, 0, 255, 128]);
  const encoded = uint8ArrayToBase64(sample);
  const decoded = base64ToUint8Array(encoded);
  assert.deepEqual(Array.from(decoded), Array.from(sample));
});

test('serializeWorkspaceBackup and parseWorkspaceBackup preserve folders, notebooks, and PDF bytes', () => {
  const folders: FolderItem[] = [
    { id: 'fld_1', name: 'Physics', parentId: null, color: '#3B82F6', createdAt: 1000 },
  ];
  const notebooks: NotebookDocument[] = [
    {
      id: 'nb_1',
      title: 'Kinematics',
      createdAt: 1000,
      updatedAt: 2000,
      defaultPaperStyle: 'cornell',
      defaultPaperTone: 'yellow',
      folderId: 'fld_1',
      coverColor: '#1E3A8A',
      favorite: true,
      pdfSourceId: 'pdf_1',
      pages: [
        {
          id: 'pg_1',
          width: 816,
          height: 1056,
          paperStyle: 'cornell',
          strokes: [],
          shapes: [],
          texts: [],
          images: [],
        },
      ],
    },
  ];
  const pdfBytes = new Uint8Array([1, 2, 3, 4, 5]);
  const pdfMap = new Map<string, Uint8Array>([['pdf_1', pdfBytes]]);

  const json = serializeWorkspaceBackup(notebooks, folders, pdfMap);
  const restored = parseWorkspaceBackup(json);

  assert.equal(restored.folders.length, 1);
  assert.equal(restored.folders[0].name, 'Physics');
  assert.equal(restored.notebooks.length, 1);
  assert.equal(restored.notebooks[0].title, 'Kinematics');
  assert.equal(restored.notebooks[0].favorite, true);
  assert.equal(restored.pdfs.length, 1);
  assert.equal(restored.pdfs[0].id, 'pdf_1');
  assert.deepEqual(Array.from(restored.pdfs[0].bytes), [1, 2, 3, 4, 5]);
});

test('parseWorkspaceBackup throws descriptive error on invalid input', () => {
  assert.throws(() => parseWorkspaceBackup('{not valid'), /valid JSON/);
  assert.throws(() => parseWorkspaceBackup('{"foo": 123}'), /missing notebooks or folders/);
});
