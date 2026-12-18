import React, { useState } from 'react';
import {
  ChevronDown,
  Columns2,
  Download,
  FileUp,
  Home,
  Moon,
  Palette,
  Pencil,
  Plus,
  Star,
  Sun,
  X,
} from 'lucide-react';
import type { NotebookDocument, WorkspaceTheme } from '../types/notes';
import { PWAInstallButton } from './PWAInstallButton';

interface TopTabBarProps {
  notebooks: NotebookDocument[];
  openTabIds: string[];
  activeTabId: string;
  theme: WorkspaceTheme;
  splitEnabled: boolean;
  splitPdfCount: number;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onCreateNotebook: () => void;
  onOpenLibrary: () => void;
  onOpenPdfPicker: () => void;
  onToggleSplit: () => void;
  onRenameNotebook: (id: string, title: string) => void;
  onCustomizeCover?: (id: string) => void;
  onToggleFavorite?: (id: string) => void;
  onExportPdf?: () => void;
  onToggleTheme: () => void;
}

export const TopTabBar: React.FC<TopTabBarProps> = React.memo(({
  notebooks,
  openTabIds,
  activeTabId,
  theme,
  splitEnabled,
  splitPdfCount,
  onSelectTab,
  onCloseTab,
  onCreateNotebook,
  onOpenLibrary,
  onOpenPdfPicker,
  onToggleSplit,
  onRenameNotebook,
  onCustomizeCover,
  onToggleFavorite,
  onExportPdf,
  onToggleTheme,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [tabMenuId, setTabMenuId] = useState<string | null>(null);

  const isNavy = theme === 'navy';
  const openDocs = openTabIds
    .map((id) => notebooks.find((n) => n.id === id))
    .filter((n): n is NotebookDocument => Boolean(n));

  const commitRename = (id: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameNotebook(id, trimmed);
    }
    setEditingId(null);
  };

  const tabActionBtnClass = isNavy
    ? 'h-7 w-7 mb-0.5 rounded-md inline-flex items-center justify-center shrink-0 transition-colors text-slate-300 hover:bg-white/[0.08] hover:text-white'
    : 'h-7 w-7 mb-0.5 rounded-md inline-flex items-center justify-center shrink-0 transition-colors text-slate-600 hover:bg-slate-200/75 hover:text-slate-900';

  const rightActionBtnClass = isNavy
    ? 'h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors border border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/[0.1] hover:text-white'
    : 'h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors border border-slate-300/80 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900';

  return (
    <header
      className={`h-10 px-2.5 sm:px-3.5 flex items-center justify-between gap-3 select-none shrink-0 relative z-40 ${
        isNavy
          ? 'bg-[#0F131A] text-slate-100 border-b border-white/[0.08]'
          : 'bg-[#F1F5F9] text-slate-800 border-b border-slate-200'
      }`}
    >
      {/* Left: Home + Document Tabs + New Tab */}
      <div className="flex items-end gap-1 min-w-0 flex-1 h-full pt-1.5">
        <button
          type="button"
          onClick={onOpenLibrary}
          aria-label="Back to Documents Library"
          title="Documents Library"
          className={tabActionBtnClass}
        >
          <Home className="w-4 h-4" />
        </button>

        <div className="flex items-end gap-1 ml-0.5 min-w-0 overflow-x-auto no-scrollbar h-full">
          {openDocs.map((doc) => {
            const isActive = doc.id === activeTabId;
            const isEditing = editingId === doc.id;

            return (
              <div key={doc.id} className="relative h-full flex items-end shrink-0">
                <div
                  className={`group h-8 max-w-[230px] rounded-t-lg px-3 flex items-center gap-1.5 text-xs transition-colors shrink-0 ${
                    isActive
                      ? isNavy
                        ? 'bg-[#161B24] text-white font-semibold border-t-2 border-x border-t-[#3B82F6] border-x-white/[0.08]'
                        : 'bg-white text-slate-900 font-semibold border-t-2 border-x border-t-[#2563EB] border-x-slate-200'
                      : isNavy
                        ? 'text-slate-400 hover:bg-white/[0.06] hover:text-slate-100'
                        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      value={draftTitle}
                      aria-label="Rename notebook"
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onBlur={() => commitRename(doc.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(doc.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="w-28 bg-white text-slate-900 px-1.5 py-0.5 rounded text-xs outline-none border border-blue-500"
                    />
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectTab(doc.id)}
                        onDoubleClick={() => {
                          setEditingId(doc.id);
                          setDraftTitle(doc.title);
                        }}
                        title="Click to switch, double-click to rename"
                        className="truncate max-w-[140px] text-left py-1 whitespace-nowrap"
                      >
                        {doc.title}
                      </button>

                      {isActive && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTabMenuId((prev) => (prev === doc.id ? null : doc.id));
                          }}
                          aria-label={`Options for ${doc.title}`}
                          className={`p-0.5 rounded opacity-75 hover:opacity-100 ${
                            isNavy ? 'hover:bg-white/10' : 'hover:bg-slate-200'
                          }`}
                        >
                          <ChevronDown className="w-3 h-3" />
                        </button>
                      )}
                    </>
                  )}

                  {openDocs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseTab(doc.id);
                      }}
                      aria-label={`Close tab ${doc.title}`}
                      className={`p-0.5 rounded opacity-65 hover:opacity-100 transition-opacity ${
                        isNavy ? 'hover:bg-white/10' : 'hover:bg-slate-200'
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {tabMenuId === doc.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="fixed mt-1 top-9 w-48 rounded-xl bg-[#1D212B] text-slate-100 border border-white/12 shadow-2xl py-1.5 z-50"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setTabMenuId(null);
                        setEditingId(doc.id);
                        setDraftTitle(doc.title);
                      }}
                      className="w-full px-3 py-1.5 text-left text-xs hover:bg-white/10 flex items-center gap-2"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Rename Notebook</span>
                    </button>
                    {!doc.pdfSourceId && onCustomizeCover && (
                      <button
                        type="button"
                        onClick={() => {
                          setTabMenuId(null);
                          onCustomizeCover(doc.id);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs hover:bg-white/10 flex items-center gap-2"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Edit Cover &amp; Paper</span>
                      </button>
                    )}
                    {onToggleFavorite && (
                      <button
                        type="button"
                        onClick={() => {
                          setTabMenuId(null);
                          onToggleFavorite(doc.id);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs hover:bg-white/10 flex items-center gap-2"
                      >
                        <Star className={`w-3.5 h-3.5 ${doc.favorite ? 'fill-amber-300 text-amber-300' : ''}`} />
                        <span>{doc.favorite ? 'Remove Favorite' : 'Add to Favorites'}</span>
                      </button>
                    )}
                    {onExportPdf && (
                      <button
                        type="button"
                        onClick={() => {
                          setTabMenuId(null);
                          onExportPdf();
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs hover:bg-white/10 flex items-center gap-2"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export PDF</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onCreateNotebook}
          aria-label="New notebook tab"
          title="New Notebook"
          className={tabActionBtnClass}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Right: Split Screen + Open PDF + Install + Theme */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSplit}
          data-testid="toggle-split-view-btn"
          aria-pressed={splitEnabled}
          title="Split Screen: Read PDFs side-by-side with notes"
          className={`h-7 px-2.5 rounded-md inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors border ${
            splitEnabled
              ? 'bg-[#2563EB] border-[#3B82F6] text-white'
              : isNavy
                ? 'border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/[0.1] hover:text-white'
                : 'border-slate-300/80 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Split</span>
          {splitEnabled && splitPdfCount > 0 && (
            <span className="px-1 rounded bg-white/20 text-[10px] font-mono tabular-nums">
              {splitPdfCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenPdfPicker}
          title="Import PDF files"
          aria-label="Open PDFs"
          className={rightActionBtnClass}
        >
          <FileUp className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">PDF</span>
        </button>

        <PWAInstallButton theme={theme} />

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isNavy ? 'Switch to Classic Light theme' : 'Switch to Navy Studio theme'}
          title={isNavy ? 'Switch to Classic Light theme' : 'Switch to Navy Studio theme'}
          className={`h-7 w-7 rounded-md inline-flex items-center justify-center shrink-0 transition-colors border ${
            isNavy
              ? 'border-white/[0.08] bg-white/[0.04] text-slate-200 hover:bg-white/[0.1] hover:text-white'
              : 'border-slate-300/80 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          {isNavy ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
});
