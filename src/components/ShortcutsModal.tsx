import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const TOOL_SHORTCUTS = [
  { keys: 'P', label: 'Ballpoint Pen' },
  { keys: 'F', label: 'Fountain Pen' },
  { keys: 'H', label: 'Highlighter' },
  { keys: 'E', label: 'Eraser' },
  { keys: 'L', label: 'Lasso Select' },
  { keys: 'T', label: 'Text Box' },
  { keys: 'S', label: 'Shapes Tool' },
  { keys: 'N', label: 'Sticky Note' },
  { keys: 'M', label: 'Study Tape Mask' },
  { keys: 'R', label: 'Laser Pointer' },
  { keys: 'V', label: 'Pan / Hand Mode' },
];

const WORKSPACE_SHORTCUTS = [
  { keys: 'Ctrl / Cmd + Z', label: 'Undo' },
  { keys: 'Ctrl / Cmd + Y', label: 'Redo' },
  { keys: 'Ctrl / Cmd + F', label: 'Search Notebook & PDF' },
  { keys: '[  /  ]', label: 'Decrease / Increase Stroke Size' },
  { keys: 'PageUp / PageDown', label: 'Previous / Next Page' },
  { keys: 'Shift + F', label: 'Presentation / Focus Mode' },
  { keys: 'Delete / Backspace', label: 'Delete Lasso Selection' },
  { keys: 'Esc', label: 'Exit Focus Mode / Close Menus' },
  { keys: '?', label: 'Toggle Shortcuts Help' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      data-testid="shortcuts-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-[#1F2024] text-slate-100 border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-bold text-white">Keyboard Shortcuts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-6 max-h-[72vh] overflow-y-auto workspace-scroll">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Tools
            </div>
            <div className="space-y-1.5">
              {TOOL_SHORTCUTS.map((item) => (
                <div
                  key={item.keys}
                  className="flex items-center justify-between gap-3 py-1 border-b border-white/6 text-xs"
                >
                  <span className="text-slate-300">{item.label}</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/10 border border-white/12 font-mono text-[11px] text-blue-200">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Navigation &amp; Editing
            </div>
            <div className="space-y-1.5">
              {WORKSPACE_SHORTCUTS.map((item) => (
                <div
                  key={item.keys}
                  className="flex items-center justify-between gap-3 py-1 border-b border-white/6 text-xs"
                >
                  <span className="text-slate-300">{item.label}</span>
                  <kbd className="px-2 py-0.5 rounded bg-white/10 border border-white/12 font-mono text-[11px] text-blue-200 whitespace-nowrap">
                    {item.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
