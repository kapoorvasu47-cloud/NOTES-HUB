import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  FileUp,
  Folder,
  FolderOpen,
  FolderPlus,
  Home,
  Keyboard,
  LayoutTemplate,
  Moon,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  FolderItem,
  NotebookDocument,
  WorkspaceTheme,
} from '../types/notes';
import {
  countNotebooksInSubtree,
  getChildFolders,
  getFolderPath,
} from '../utils/folderTree';
import { PAPER_STYLE_LABEL_MAP } from '../utils/templates';
import { CoverArtwork } from './CoverArtwork';

type LibrarySection = 'documents' | 'favorites' | 'shared' | 'trash';
type SortKey = 'date' | 'name';

interface JournalHomeViewProps {
  folders: FolderItem[];
  notebooks: NotebookDocument[];
  openTabIds: string[];
  activeTabId: string;
  activeFolderId: string | null;
  theme: WorkspaceTheme;
  onSelectFolder: (folderId: string | null) => void;
  onOpenNotebook: (notebookId: string) => void;
  onOpenNewNotebookModal: (initialTab?: 'cover' | 'paper') => void;
  onOpenCustomizeCoverModal: (notebookId: string) => void;
  onToggleFavoriteNotebook: (notebookId: string) => void;
  onDuplicateNotebook: (notebookId: string) => void;
  onTrashNotebook: (notebookId: string) => void;
  onRestoreNotebook: (notebookId: string) => void;
  onDeleteNotebookForever: (notebookId: string) => void;
  onRenameNotebook: (notebookId: string, title: string) => void;
  onMoveNotebook: (notebookId: string, folderId: string | null) => void;
  onCreateFolder: (name: string, parentId: string | null, color: string) => void;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onOpenPdfPicker: () => void;
  onLoadSamplePdf: () => void;
  onToggleTheme: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onOpenShortcuts: () => void;
}

const FOLDER_COLORS = ['#3B82F6', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'];

function formatLibraryTimestamp(ts: number): string {
  const d = new Date(ts);
  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} at ${timePart}`;
}

export const JournalHomeView: React.FC<JournalHomeViewProps> = ({
  folders,
  notebooks,
  openTabIds,
  activeTabId,
  activeFolderId,
  theme,
  onSelectFolder,
  onOpenNotebook,
  onOpenNewNotebookModal,
  onOpenCustomizeCoverModal,
  onToggleFavoriteNotebook,
  onDuplicateNotebook,
  onTrashNotebook,
  onRestoreNotebook,
  onDeleteNotebookForever,
  onRenameNotebook,
  onMoveNotebook,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenPdfPicker,
  onLoadSamplePdf,
  onToggleTheme,
  onExportBackup,
  onImportBackup,
  onOpenShortcuts,
}) => {
  const [section, setSection] = useState<LibrarySection>('documents');
  const [sortBy, setSortBy] = useState<SortKey>('date');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [cardMenuId, setCardMenuId] = useState<string | null>(null);
  const [moveTargetId, setMoveTargetId] = useState<string | null>(null);
  const [foldersExpanded, setFoldersExpanded] = useState(true);
  const backupInputRef = React.useRef<HTMLInputElement | null>(null);
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(
    () => new Set(folders.map((f) => f.id))
  );

  // Create Folder modal
  const [folderDialog, setFolderDialog] = useState<{
    open: boolean;
    parentId: string | null;
    name: string;
    color: string;
  }>({ open: false, parentId: null, name: '', color: FOLDER_COLORS[0] });

  // Inline rename states
  const [renamingNotebookId, setRenamingNotebookId] = useState<string | null>(null);
  const [notebookDraftTitle, setNotebookDraftTitle] = useState('');
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderDraftName, setFolderDraftName] = useState('');

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setNewMenuOpen(false);
      setSortMenuOpen(false);
      setSettingsMenuOpen(false);
      setCardMenuId(null);
      setMoveTargetId(null);
      setFolderDialog((prev) => (prev.open ? { ...prev, open: false } : prev));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const isNavy = theme === 'navy';

  const activeNotebooks = useMemo(
    () => notebooks.filter((n) => !n.trashedAt),
    [notebooks]
  );
  const trashedNotebooks = useMemo(
    () => notebooks.filter((n) => Boolean(n.trashedAt)),
    [notebooks]
  );

  const openTabs = useMemo(
    () =>
      openTabIds
        .map((id) => activeNotebooks.find((n) => n.id === id))
        .filter((n): n is NotebookDocument => Boolean(n)),
    [openTabIds, activeNotebooks]
  );

  const breadcrumbPath = useMemo(
    () => getFolderPath(folders, activeFolderId),
    [folders, activeFolderId]
  );

  const visibleFolders = useMemo(() => {
    if (section !== 'documents') return [];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return folders.filter((f) => f.name.toLowerCase().includes(q));
    }
    return getChildFolders(folders, activeFolderId);
  }, [folders, activeFolderId, searchQuery, section]);

  const visibleNotebooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list: NotebookDocument[];
    if (section === 'trash') {
      list = trashedNotebooks;
    } else if (section === 'favorites') {
      list = activeNotebooks.filter((n) => n.favorite);
    } else if (section === 'shared') {
      list = activeNotebooks.filter((n) => Boolean(n.pdfSourceId));
    } else if (q) {
      list = activeNotebooks;
    } else if (activeFolderId === null) {
      list = activeNotebooks;
    } else {
      list = activeNotebooks.filter((n) => n.folderId === activeFolderId);
    }

    if (q) {
      list = list.filter((n) => n.title.toLowerCase().includes(q));
    }

    return [...list].sort((a, b) =>
      sortBy === 'name'
        ? a.title.localeCompare(b.title)
        : b.updatedAt - a.updatedAt
    );
  }, [section, trashedNotebooks, activeNotebooks, activeFolderId, searchQuery, sortBy]);

  const flatFolderOptions = useMemo(() => {
    const out: Array<{ id: string; label: string }> = [];
    const walk = (parentId: string | null, depth: number) => {
      for (const child of getChildFolders(folders, parentId)) {
        out.push({ id: child.id, label: `${depth > 0 ? '— '.repeat(depth) : ''}${child.name}` });
        walk(child.id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [folders]);

  const toggleExpandFolder = (id: string) => {
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openNewFolderModal = (parentId: string | null) => {
    if (parentId) {
      setExpandedFolderIds((prev) => new Set(prev).add(parentId));
    }
    setFolderDialog({
      open: true,
      parentId,
      name: '',
      color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length],
    });
  };

  const handleSubmitFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = folderDialog.name.trim();
    if (!trimmed) return;
    onCreateFolder(trimmed, folderDialog.parentId, folderDialog.color);
    setFolderDialog((prev) => ({ ...prev, open: false, name: '' }));
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulkAction = (action: 'favorite' | 'trash' | 'restore' | 'delete-forever') => {
    selectedIds.forEach((id) => {
      if (action === 'favorite') onToggleFavoriteNotebook(id);
      else if (action === 'trash') onTrashNotebook(id);
      else if (action === 'restore') onRestoreNotebook(id);
      else if (action === 'delete-forever') onDeleteNotebookForever(id);
    });
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  const renderFolderTree = (parentId: string | null, depth = 0): React.ReactNode => {
    const children = getChildFolders(folders, parentId);
    if (children.length === 0) return null;

    return children.map((folder) => {
      const hasChildren = folders.some((f) => f.parentId === folder.id);
      const isExpanded = expandedFolderIds.has(folder.id);
      const isSelected = section === 'documents' && activeFolderId === folder.id;
      const count = countNotebooksInSubtree(folders, activeNotebooks, folder.id);

      return (
        <div key={folder.id}>
          <div
            className={`group flex items-center gap-1 rounded-lg pr-1.5 py-1.5 text-xs transition-colors ${
              isSelected
                ? isNavy
                  ? 'bg-[#1D396C] text-white font-medium'
                  : 'bg-blue-50 text-blue-900 font-medium'
                : isNavy
                  ? 'text-slate-300 hover:bg-white/6'
                  : 'text-slate-700 hover:bg-black/5'
            }`}
            style={{ paddingLeft: `${10 + depth * 14}px` }}
          >
            {hasChildren ? (
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  toggleExpandFolder(folder.id);
                }}
                aria-label={isExpanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
                className="w-4 h-4 flex items-center justify-center rounded opacity-70 hover:opacity-100 shrink-0"
              >
                {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </button>
            ) : (
              <span className="w-4 h-4 shrink-0" />
            )}

            <button
              type="button"
              onClick={() => {
                setSection('documents');
                onSelectFolder(folder.id);
              }}
              className="flex-1 flex items-center gap-2 min-w-0 text-left"
            >
              {isSelected ? (
                <FolderOpen className="w-3.5 h-3.5 shrink-0" style={{ color: folder.color }} />
              ) : (
                <Folder className="w-3.5 h-3.5 shrink-0" style={{ color: folder.color }} />
              )}
              <span className="truncate">{folder.name}</span>
            </button>

            <span className="text-[10px] opacity-55 tabular-nums mr-0.5">{count}</span>
            <button
              type="button"
              onClick={(ev) => {
                ev.stopPropagation();
                openNewFolderModal(folder.id);
              }}
              title={`Add subfolder in ${folder.name}`}
              aria-label={`Add subfolder in ${folder.name}`}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/15"
            >
              <FolderPlus className="w-3 h-3" />
            </button>
          </div>
          {hasChildren && isExpanded && <div>{renderFolderTree(folder.id, depth + 1)}</div>}
        </div>
      );
    });
  };

  const sectionHeading =
    section === 'favorites'
      ? 'Favorites'
      : section === 'shared'
        ? 'PDFs & Shared'
        : section === 'trash'
          ? 'Trash'
          : activeFolderId && breadcrumbPath.length > 0
            ? breadcrumbPath[breadcrumbPath.length - 1].name
            : 'Documents';

  return (
    <div
      data-testid="journal-home-view"
      data-theme={theme}
      onClick={() => {
        setNewMenuOpen(false);
        setSortMenuOpen(false);
        setSettingsMenuOpen(false);
        setCardMenuId(null);
      }}
      className={`h-screen w-screen flex flex-col overflow-hidden ${
        isNavy ? 'bg-[#161618] text-slate-100' : 'bg-[#F5F4F0] text-slate-900'
      }`}
    >
      <input
        ref={backupInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        aria-label="Import workspace backup JSON"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) onImportBackup(file);
        }}
      />
      {/* Top Thin Window Tab Strip matching reference */}
      <div
        className={`h-10 px-2 flex items-center gap-1.5 border-b shrink-0 ${
          isNavy ? 'bg-[#1A1A1D] border-white/8' : 'bg-[#E7E5DF] border-slate-300'
        }`}
      >
        <div
          className={`h-8 px-2.5 rounded-t-lg flex items-center justify-center ${
            isNavy ? 'bg-[#252527] text-white' : 'bg-white text-slate-900'
          }`}
          title="Library Home"
        >
          <Home className="w-4 h-4" />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-1">
          {openTabs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => onOpenNotebook(doc.id)}
              className={`h-8 max-w-[200px] px-3 rounded-lg flex items-center gap-2 text-xs truncate transition-colors shrink-0 ${
                doc.id === activeTabId
                  ? isNavy
                    ? 'text-slate-100 bg-white/8 hover:bg-white/12'
                    : 'text-slate-900 bg-white/80 hover:bg-white'
                  : isNavy
                    ? 'text-slate-400 hover:bg-white/6 hover:text-slate-200'
                    : 'text-slate-600 hover:bg-black/5'
              }`}
            >
              <span className="truncate">{doc.title}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onOpenNewNotebookModal('cover')}
          aria-label="Quick create notebook"
          title="New Notebook"
          className={`h-7 w-7 rounded-md inline-flex items-center justify-center transition-colors ${
            isNavy ? 'text-slate-300 hover:bg-white/10' : 'text-slate-700 hover:bg-black/5'
          }`}
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Main Split: Sidebar + Documents Stage */}
      <div className="flex-1 flex min-h-0">
        {/* Left Navigation Sidebar */}
        <aside
          aria-label="Library navigation"
          className={`w-[228px] shrink-0 border-r flex flex-col hidden md:flex ${
            isNavy ? 'bg-[#232325] border-white/8' : 'bg-[#ECEAE4] border-slate-200'
          }`}
        >
          <div className="px-5 pt-6 pb-5">
            <h1 className="text-[26px] font-bold tracking-tight">NoteInk</h1>
          </div>

          <nav className="px-3 space-y-1">
            <button
              type="button"
              onClick={() => {
                setSection('documents');
                onSelectFolder(null);
              }}
              className={`w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13px] font-medium transition-colors ${
                section === 'documents' && activeFolderId === null
                  ? isNavy
                    ? 'bg-[#1F3A67] text-white'
                    : 'bg-[#1D396C] text-white'
                  : isNavy
                    ? 'text-slate-200 hover:bg-white/6'
                    : 'text-slate-800 hover:bg-black/5'
              }`}
            >
              <Folder className="w-4 h-4 text-[#4DA3FF] fill-[#4DA3FF]/25" />
              <span>Documents</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('favorites')}
              className={`w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13px] font-medium transition-colors ${
                section === 'favorites'
                  ? isNavy
                    ? 'bg-[#1F3A67] text-white'
                    : 'bg-[#1D396C] text-white'
                  : isNavy
                    ? 'text-slate-200 hover:bg-white/6'
                    : 'text-slate-800 hover:bg-black/5'
              }`}
            >
              <Star className="w-4 h-4 text-slate-300" />
              <span>Favorites</span>
            </button>

            <button
              type="button"
              onClick={() => setSection('shared')}
              className={`w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13px] font-medium transition-colors ${
                section === 'shared'
                  ? isNavy
                    ? 'bg-[#1F3A67] text-white'
                    : 'bg-[#1D396C] text-white'
                  : isNavy
                    ? 'text-slate-200 hover:bg-white/6'
                    : 'text-slate-800 hover:bg-black/5'
              }`}
            >
              <Users className="w-4 h-4 text-slate-300" />
              <span>PDFs &amp; Shared</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenNewNotebookModal('paper')}
              className={`w-full h-10 px-3 rounded-xl flex items-center gap-3 text-[13px] font-medium transition-colors ${
                isNavy
                  ? 'text-slate-200 hover:bg-white/6'
                  : 'text-slate-800 hover:bg-black/5'
              }`}
            >
              <LayoutTemplate className="w-4 h-4 text-slate-300" />
              <span>Templates</span>
            </button>
          </nav>

          <div
            className={`mx-4 my-3 border-t ${isNavy ? 'border-white/10' : 'border-slate-300/70'}`}
          />

          <div className="px-3">
            <button
              type="button"
              onClick={() => setSection('trash')}
              className={`w-full h-10 px-3 rounded-xl flex items-center justify-between text-[13px] font-medium transition-colors ${
                section === 'trash'
                  ? isNavy
                    ? 'bg-[#1F3A67] text-white'
                    : 'bg-[#1D396C] text-white'
                  : isNavy
                    ? 'text-slate-200 hover:bg-white/6'
                    : 'text-slate-800 hover:bg-black/5'
              }`}
            >
              <span className="flex items-center gap-3">
                <Trash2 className="w-4 h-4 text-slate-300" />
                <span>Trash</span>
              </span>
              {trashedNotebooks.length > 0 && (
                <span className="text-[11px] tabular-nums opacity-70">
                  {trashedNotebooks.length}
                </span>
              )}
            </button>
          </div>

          {/* Collapsible Folders Tree */}
          <div className="mt-4 flex-1 flex flex-col min-h-0 px-3">
            <div className="flex items-center justify-between px-2 py-1.5">
              <button
                type="button"
                onClick={() => setFoldersExpanded((v) => !v)}
                className="flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200"
              >
                {foldersExpanded ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
                <span>Folders</span>
              </button>
              <button
                type="button"
                onClick={() => openNewFolderModal(null)}
                aria-label="Create root folder"
                title="New folder"
                className="p-1 rounded hover:bg-white/10 text-blue-400"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>
            {foldersExpanded && (
              <div className="flex-1 overflow-y-auto workspace-scroll pb-4 space-y-0.5">
                {renderFolderTree(null)}
              </div>
            )}
          </div>
        </aside>

        {/* Main Content Canvas */}
        <main className="flex-1 overflow-y-auto workspace-scroll px-6 py-5 sm:px-9 sm:py-6">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* Top-right Search & Settings/Theme icons */}
            <div className="flex items-center justify-end gap-2">
              {searchOpen ? (
                <div
                  className={`flex items-center gap-2 h-8 px-3 rounded-full border w-64 ${
                    isNavy
                      ? 'bg-[#252527] border-white/15 text-white'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
                  <input
                    autoFocus
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search notebooks..."
                    aria-label="Search notebooks"
                    className="flex-1 bg-transparent text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    aria-label="Close search"
                    className="opacity-65 hover:opacity-100"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  aria-label="Search documents"
                  title="Search"
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors ${
                    isNavy ? 'text-slate-300 hover:bg-white/10' : 'text-slate-700 hover:bg-black/8'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isNavy ? 'Switch to Light theme' : 'Switch to Dark Navy theme'}
                title={isNavy ? 'Switch to Light theme' : 'Switch to Dark Navy theme'}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors ${
                  isNavy ? 'text-slate-300 hover:bg-white/10' : 'text-slate-700 hover:bg-black/8'
                }`}
              >
                {isNavy ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  data-testid="library-settings-btn"
                  onClick={() => {
                    setNewMenuOpen(false);
                    setSortMenuOpen(false);
                    setSettingsMenuOpen((v) => !v);
                  }}
                  aria-label="Library tools and backup"
                  aria-expanded={settingsMenuOpen}
                  title="Backup & Study Tools"
                  className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-colors ${
                    settingsMenuOpen
                      ? 'bg-[#0A84FF] text-white'
                      : isNavy
                        ? 'text-slate-300 hover:bg-white/10'
                        : 'text-slate-700 hover:bg-black/8'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>

                {settingsMenuOpen && (
                  <div
                    data-testid="library-settings-menu"
                    className={`absolute right-0 mt-2 w-56 rounded-xl border shadow-2xl py-1.5 z-40 ${
                      isNavy
                        ? 'bg-[#262629] border-white/12 text-slate-100'
                        : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsMenuOpen(false);
                        onExportBackup();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-blue-500/15 flex items-center gap-2.5"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-400" />
                      <span>Export Backup (.json)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsMenuOpen(false);
                        backupInputRef.current?.click();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-blue-500/15 flex items-center gap-2.5"
                    >
                      <Upload className="w-3.5 h-3.5 text-blue-400" />
                      <span>Restore Backup (.json)</span>
                    </button>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsMenuOpen(false);
                        onLoadSamplePdf();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-blue-500/15 flex items-center gap-2.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Load Sample Study PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsMenuOpen(false);
                        onOpenShortcuts();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-blue-500/15 flex items-center gap-2.5"
                    >
                      <Keyboard className="w-3.5 h-3.5 text-slate-400" />
                      <span>Keyboard Shortcuts</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Section Title + Actions (+ New v | Date v | Select) */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                {section === 'documents' && activeFolderId !== null && (
                  <nav aria-label="Folder breadcrumb" className="flex items-center gap-1 text-xs text-slate-400">
                    <button
                      type="button"
                      onClick={() => onSelectFolder(null)}
                      className="hover:underline text-blue-400"
                    >
                      Documents
                    </button>
                    {breadcrumbPath.map((crumb) => (
                      <React.Fragment key={crumb.id}>
                        <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                        <button
                          type="button"
                          onClick={() => onSelectFolder(crumb.id)}
                          className="hover:underline"
                        >
                          {crumb.name}
                        </button>
                      </React.Fragment>
                    ))}
                  </nav>
                )}
                <h2 className="text-[30px] font-bold tracking-tight leading-none">
                  {sectionHeading}
                </h2>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Mobile section switcher */}
                <div className="flex md:hidden items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSection('documents')}
                    className={`px-2.5 py-1.5 rounded-full text-xs font-medium ${
                      section === 'documents' ? 'bg-[#1D396C] text-white' : 'bg-white/10'
                    }`}
                  >
                    Docs
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection('favorites')}
                    className={`px-2.5 py-1.5 rounded-full text-xs font-medium ${
                      section === 'favorites' ? 'bg-[#1D396C] text-white' : 'bg-white/10'
                    }`}
                  >
                    ★
                  </button>
                </div>

                {/* Bright Blue + New v Dropdown */}
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    data-testid="library-new-btn"
                    onClick={() => {
                      setSortMenuOpen(false);
                      setSettingsMenuOpen(false);
                      setNewMenuOpen((v) => !v);
                    }}
                    className="h-9 px-4 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-90" />
                  </button>

                  {newMenuOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-48 rounded-xl border shadow-2xl py-1.5 z-40 ${
                        isNavy
                          ? 'bg-[#262629] border-white/12 text-slate-100'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        data-testid="new-notebook-option"
                        onClick={() => {
                          setNewMenuOpen(false);
                          onOpenNewNotebookModal('cover');
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-blue-500/15 flex items-center gap-2.5"
                      >
                        <Plus className="w-3.5 h-3.5 text-blue-400" />
                        <span>Notebook</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewMenuOpen(false);
                          openNewFolderModal(activeFolderId);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-blue-500/15 flex items-center gap-2.5"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-blue-400" />
                        <span>{activeFolderId ? 'Subfolder' : 'Folder'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewMenuOpen(false);
                          onOpenPdfPicker();
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium hover:bg-blue-500/15 flex items-center gap-2.5"
                      >
                        <FileUp className="w-3.5 h-3.5 text-blue-400" />
                        <span>Import PDFs</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Date / Name Sort Pill */}
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMenuOpen(false);
                      setSortMenuOpen((v) => !v);
                    }}
                    className={`h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                      isNavy
                        ? 'bg-[#252528] border-white/10 text-slate-200 hover:bg-[#2E2E32]'
                        : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span>{sortBy === 'date' ? 'Date' : 'Name'}</span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-75" />
                  </button>
                  {sortMenuOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-36 rounded-xl border shadow-xl py-1 z-40 ${
                        isNavy
                          ? 'bg-[#262629] border-white/12 text-slate-100'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy('date');
                          setSortMenuOpen(false);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-blue-500/15"
                      >
                        <span>Date</span>
                        {sortBy === 'date' && <Check className="w-3.5 h-3.5 text-blue-400" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSortBy('name');
                          setSortMenuOpen(false);
                        }}
                        className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-blue-500/15"
                      >
                        <span>Name</span>
                        {sortBy === 'name' && <Check className="w-3.5 h-3.5 text-blue-400" />}
                      </button>
                    </div>
                  )}
                </div>

                {/* Circular Select Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setSelectMode((v) => !v);
                    setSelectedIds(new Set());
                  }}
                  aria-label="Select multiple notebooks"
                  aria-pressed={selectMode}
                  title="Select notebooks"
                  className={`w-9 h-9 rounded-full border inline-flex items-center justify-center transition-colors ${
                    selectMode
                      ? 'bg-[#0A84FF] border-[#0A84FF] text-white'
                      : isNavy
                        ? 'bg-[#252528] border-white/10 text-slate-300 hover:bg-[#2E2E32]'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bulk Selection Bar */}
            {selectMode && selectedIds.size > 0 && (
              <div
                className={`px-4 py-2.5 rounded-xl flex items-center justify-between gap-3 border ${
                  isNavy ? 'bg-[#252528] border-white/12' : 'bg-white border-slate-200 shadow-xs'
                }`}
              >
                <span className="text-xs font-semibold">
                  {selectedIds.size} selected
                </span>
                <div className="flex items-center gap-2">
                  {section !== 'trash' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('favorite')}
                        className="px-3 py-1 rounded-full text-xs bg-white/10 hover:bg-white/18 font-medium"
                      >
                        Toggle Favorite
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('trash')}
                        className="px-3 py-1 rounded-full text-xs bg-red-500/20 text-red-300 hover:bg-red-500/30 font-medium"
                      >
                        Move to Trash
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('restore')}
                        className="px-3 py-1 rounded-full text-xs bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 font-medium"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBulkAction('delete-forever')}
                        className="px-3 py-1 rounded-full text-xs bg-red-500/20 text-red-300 hover:bg-red-500/30 font-medium"
                      >
                        Delete Forever
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Subfolders Row (clean pills/cards when inside Documents & folders exist) */}
            {section === 'documents' && visibleFolders.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {visibleFolders.map((folder) => {
                  const docCount = countNotebooksInSubtree(folders, activeNotebooks, folder.id);
                  const isRenaming = renamingFolderId === folder.id;
                  return (
                    <div
                      key={folder.id}
                      className={`group flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border transition-colors ${
                        isNavy
                          ? 'bg-[#232326] border-white/10 hover:border-white/25'
                          : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
                      }`}
                    >
                      {isRenaming ? (
                        <input
                          autoFocus
                          value={folderDraftName}
                          onChange={(e) => setFolderDraftName(e.target.value)}
                          onBlur={() => {
                            if (folderDraftName.trim()) {
                              onRenameFolder(folder.id, folderDraftName.trim());
                            }
                            setRenamingFolderId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (folderDraftName.trim()) {
                                onRenameFolder(folder.id, folderDraftName.trim());
                              }
                              setRenamingFolderId(null);
                            }
                            if (e.key === 'Escape') setRenamingFolderId(null);
                          }}
                          className="w-28 bg-white text-slate-900 rounded px-1.5 py-0.5 text-xs outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectFolder(folder.id)}
                          className="flex items-center gap-2 text-left"
                        >
                          <Folder className="w-4 h-4 shrink-0" style={{ color: folder.color }} />
                          <span className="text-xs font-semibold">{folder.name}</span>
                          <span className="text-[11px] opacity-55 tabular-nums">{docCount}</span>
                        </button>
                      )}
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingFolderId(folder.id);
                            setFolderDraftName(folder.name);
                          }}
                          aria-label={`Rename folder ${folder.name}`}
                          className="p-1 rounded hover:bg-white/10"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteFolder(folder.id)}
                          aria-label={`Delete folder ${folder.name}`}
                          className="p-1 rounded hover:bg-red-500/20 text-red-400"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Upright Book Covers Grid */}
            {visibleNotebooks.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed p-12 text-center space-y-3 ${
                  isNavy
                    ? 'border-white/12 bg-white/[0.02] text-slate-400'
                    : 'border-slate-300 bg-white/70 text-slate-600'
                }`}
              >
                <p className="text-sm font-medium">
                  {section === 'favorites'
                    ? 'No favorite notebooks yet. Tap the star on any cover to pin it here.'
                    : section === 'trash'
                      ? 'Trash is empty.'
                      : section === 'shared'
                        ? 'No PDF documents imported yet.'
                        : 'No notebooks here yet.'}
                </p>
                {section === 'documents' && (
                  <button
                    type="button"
                    onClick={() => onOpenNewNotebookModal('cover')}
                    className="h-9 px-4 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-xs font-semibold"
                  >
                    + Create Notebook
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap gap-x-7 gap-y-8">
                {visibleNotebooks.map((nb) => {
                  const isPdf = Boolean(nb.pdfSourceId);
                  const coverColor = nb.coverColor || (isPdf ? '#334155' : '#B6A993');
                  const coverStyle = nb.coverStyle ?? 'classic-spine';
                  const isSelected = selectedIds.has(nb.id);
                  const isRenaming = renamingNotebookId === nb.id;
                  const subtitle = isPdf
                    ? 'PDF Document'
                    : PAPER_STYLE_LABEL_MAP[nb.defaultPaperStyle] ?? 'Notebook';

                  return (
                    <div
                      key={nb.id}
                      data-testid={`library-card-${nb.id}`}
                      className="w-[148px] sm:w-[158px] flex flex-col items-center text-center relative group"
                    >
                      {/* Upright 3:4 Cover Card */}
                      <div className="relative w-full">
                        <button
                          type="button"
                          onClick={() =>
                            selectMode ? toggleSelectItem(nb.id) : onOpenNotebook(nb.id)
                          }
                          aria-label={`Open ${nb.title}`}
                          className={`w-full block rounded-r-xl rounded-l-[4px] transition-transform hover:-translate-y-0.5 ${
                            isSelected ? 'ring-2 ring-[#0A84FF] ring-offset-2 ring-offset-[#161618]' : ''
                          }`}
                        >
                          <CoverArtwork
                            title={nb.title}
                            subtitle={subtitle}
                            metaText={`${nb.pages.length}p`}
                            coverColor={coverColor}
                            coverStyle={coverStyle}
                            isPdf={isPdf}
                            isNavy={isNavy}
                            upright
                          />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavoriteNotebook(nb.id);
                          }}
                          aria-label={nb.favorite ? `Unfavorite ${nb.title}` : `Favorite ${nb.title}`}
                          title={nb.favorite ? 'Remove from Favorites' : 'Add to Favorites'}
                          className={`absolute top-2.5 right-2.5 z-20 w-6 h-6 rounded-md flex items-center justify-center transition-colors ${
                            nb.favorite
                              ? 'bg-black/40 text-amber-300'
                              : 'bg-black/20 text-white/75 hover:bg-black/40 hover:text-white'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${nb.favorite ? 'fill-amber-300' : ''}`} />
                        </button>

                        {selectMode && (
                          <div
                            className={`absolute top-2 left-3.5 z-20 w-5 h-5 rounded-full border flex items-center justify-center pointer-events-none ${
                              isSelected
                                ? 'bg-[#0A84FF] border-[#0A84FF] text-white'
                                : 'bg-black/45 border-white/60 text-transparent'
                            }`}
                          >
                            <Check className="w-3 h-3" />
                          </div>
                        )}
                      </div>

                      {/* Title + Chevron Menu */}
                      <div className="mt-2.5 w-full relative" onClick={(e) => e.stopPropagation()}>
                        {isRenaming ? (
                          <input
                            autoFocus
                            value={notebookDraftTitle}
                            aria-label="Rename notebook"
                            onChange={(e) => setNotebookDraftTitle(e.target.value)}
                            onBlur={() => {
                              if (notebookDraftTitle.trim()) {
                                onRenameNotebook(nb.id, notebookDraftTitle.trim());
                              }
                              setRenamingNotebookId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                if (notebookDraftTitle.trim()) {
                                  onRenameNotebook(nb.id, notebookDraftTitle.trim());
                                }
                                setRenamingNotebookId(null);
                              }
                              if (e.key === 'Escape') setRenamingNotebookId(null);
                            }}
                            className="w-full bg-white text-slate-900 border border-blue-500 rounded px-2 py-0.5 text-xs text-center outline-none"
                          />
                        ) : (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenNotebook(nb.id)}
                              className="text-[13px] font-medium leading-snug line-clamp-2 hover:underline"
                            >
                              {nb.title}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCardMenuId((prev) => (prev === nb.id ? null : nb.id))
                              }
                              aria-label={`Actions for ${nb.title}`}
                              className="p-0.5 rounded opacity-70 hover:opacity-100 shrink-0"
                            >
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <div
                          className={`mt-0.5 text-[11px] tabular-nums ${
                            isNavy ? 'text-slate-400' : 'text-slate-500'
                          }`}
                        >
                          {formatLibraryTimestamp(nb.updatedAt)}
                        </div>

                        {cardMenuId === nb.id && (
                          <div
                            className={`absolute left-1/2 -translate-x-1/2 mt-1.5 w-44 rounded-xl border shadow-2xl py-1.5 z-40 text-left ${
                              isNavy
                                ? 'bg-[#262629] border-white/12 text-slate-100'
                                : 'bg-white border-slate-200 text-slate-800'
                            }`}
                          >
                            {section === 'trash' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCardMenuId(null);
                                    onRestoreNotebook(nb.id);
                                  }}
                                  className="w-full px-3 py-1.5 text-xs hover:bg-blue-500/15 flex items-center gap-2"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-blue-400" />
                                  <span>Restore</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCardMenuId(null);
                                    onDeleteNotebookForever(nb.id);
                                  }}
                                  className="w-full px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/15 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete Forever</span>
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCardMenuId(null);
                                    setRenamingNotebookId(nb.id);
                                    setNotebookDraftTitle(nb.title);
                                  }}
                                  className="w-full px-3 py-1.5 text-xs hover:bg-blue-500/15 flex items-center gap-2"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Rename</span>
                                </button>
                                {!isPdf && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCardMenuId(null);
                                      onOpenCustomizeCoverModal(nb.id);
                                    }}
                                    className="w-full px-3 py-1.5 text-xs hover:bg-blue-500/15 flex items-center gap-2"
                                  >
                                    <Palette className="w-3.5 h-3.5" />
                                    <span>Customize Cover</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCardMenuId(null);
                                    onDuplicateNotebook(nb.id);
                                  }}
                                  className="w-full px-3 py-1.5 text-xs hover:bg-blue-500/15 flex items-center gap-2"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Duplicate</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCardMenuId(null);
                                    setMoveTargetId(nb.id);
                                  }}
                                  className="w-full px-3 py-1.5 text-xs hover:bg-blue-500/15 flex items-center gap-2"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Move to Folder</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCardMenuId(null);
                                    onToggleFavoriteNotebook(nb.id);
                                  }}
                                  className="w-full px-3 py-1.5 text-xs hover:bg-blue-500/15 flex items-center gap-2"
                                >
                                  <Star className="w-3.5 h-3.5" />
                                  <span>{nb.favorite ? 'Unfavorite' : 'Favorite'}</span>
                                </button>
                                <div className="my-1 border-t border-white/10" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCardMenuId(null);
                                    onTrashNotebook(nb.id);
                                  }}
                                  className="w-full px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/15 flex items-center gap-2"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Move to Trash</span>
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Create Folder Modal */}
      {folderDialog.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create folder"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setFolderDialog((prev) => ({ ...prev, open: false }))}
        >
          <form
            onSubmit={handleSubmitFolder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#252527] text-slate-100 rounded-2xl border border-white/12 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {folderDialog.parentId ? 'New Subfolder' : 'New Folder'}
              </h3>
              <button
                type="button"
                onClick={() => setFolderDialog((prev) => ({ ...prev, open: false }))}
                aria-label="Close folder dialog"
                className="p-1 rounded hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              autoFocus
              required
              type="text"
              value={folderDialog.name}
              onChange={(e) => setFolderDialog((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Folder name..."
              className="w-full h-9 px-3 text-xs bg-[#1A1A1C] border border-white/12 rounded-lg text-white outline-none focus:border-blue-500"
            />
            <div className="flex items-center gap-2">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFolderDialog((prev) => ({ ...prev, color: c }))}
                  aria-label={`Folder color ${c}`}
                  className={`w-6 h-6 rounded-full ${
                    folderDialog.color === c ? 'ring-2 ring-white scale-110' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFolderDialog((prev) => ({ ...prev, open: false }))}
                className="h-8 px-4 rounded-full bg-[#3A3A3E] text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-full bg-[#0A84FF] text-white text-xs font-semibold"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move Notebook to Folder Modal */}
      {moveTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Move notebook to folder"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setMoveTargetId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#252527] text-slate-100 rounded-2xl border border-white/12 shadow-2xl p-4 space-y-2"
          >
            <div className="flex items-center justify-between pb-1">
              <h3 className="text-sm font-bold">Move to Folder</h3>
              <button
                type="button"
                onClick={() => setMoveTargetId(null)}
                className="p-1 rounded hover:bg-white/10 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onMoveNotebook(moveTargetId, null);
                setMoveTargetId(null);
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-white/10"
            >
              Documents (Root)
            </button>
            {flatFolderOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onMoveNotebook(moveTargetId, opt.id);
                  setMoveTargetId(null);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-white/10"
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
