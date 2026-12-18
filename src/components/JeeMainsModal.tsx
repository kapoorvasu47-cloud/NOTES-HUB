import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  GraduationCap,
  Minus,
  Pause,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type { WorkspaceTheme } from '../types/notes';
import {
  JEE_EXAM_PRESETS,
  JEE_TAG_PRESETS,
  computeJeeScore,
  filterJeeFormulaCards,
  formatExamClock,
  formatJeeFormulaCardForPage,
  type JeeExamPreset,
  type JeeFormulaCard,
  type JeeScoreState,
  type JeeSubject,
} from '../utils/jeeMains';

interface JeeMainsModalProps {
  open: boolean;
  theme: WorkspaceTheme;
  timerRunning: boolean;
  timerSeconds: number;
  timerPresetId: string;
  score: JeeScoreState;
  pinnedHudOpen: boolean;
  omrAnswers: Record<number, 'A' | 'B' | 'C' | 'D'>;
  onClose: () => void;
  onSelectPreset: (preset: JeeExamPreset) => void;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onRecordScore: (delta: 'correct' | 'wrong' | 'skip' | 'reset') => void;
  onTogglePinnedHud: () => void;
  onStampFormulaCard: (card: JeeFormulaCard) => void;
  onStampTagNote: (label: string, color: string) => void;
  onSetOmrAnswer: (qNum: number, option: 'A' | 'B' | 'C' | 'D' | null) => void;
  onResetOmr: () => void;
}

const SUBJECT_TABS: Array<{ id: JeeSubject | 'all'; label: string }> = [
  { id: 'all', label: 'All Subjects' },
  { id: 'physics', label: 'Physics' },
  { id: 'chemistry', label: 'Chemistry' },
  { id: 'maths', label: 'Maths' },
  { id: 'constants', label: 'SI Constants' },
];

export const JeeMainsModal: React.FC<JeeMainsModalProps> = ({
  open,
  theme,
  timerRunning,
  timerSeconds,
  timerPresetId,
  score,
  pinnedHudOpen,
  omrAnswers,
  onClose,
  onSelectPreset,
  onToggleTimer,
  onResetTimer,
  onRecordScore,
  onTogglePinnedHud,
  onStampFormulaCard,
  onStampTagNote,
  onSetOmrAnswer,
  onResetOmr,
}) => {
  const isNavy = theme === 'navy';
  const [activeTab, setActiveTab] = useState<'timer' | 'formulas' | 'practice'>('timer');
  const [subjectFilter, setSubjectFilter] = useState<JeeSubject | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [stampedCardId, setStampedCardId] = useState<string | null>(null);

  const filteredCards = useMemo(
    () => filterJeeFormulaCards(searchQuery, subjectFilter),
    [searchQuery, subjectFilter]
  );

  const scoreMetrics = useMemo(() => computeJeeScore(score), [score]);

  if (!open) return null;

  const surfaceCls = isNavy
    ? 'bg-[#161B24] text-slate-100 border-white/12'
    : 'bg-white text-slate-900 border-slate-200';
  const mutedCls = isNavy ? 'text-slate-400' : 'text-slate-500';
  const cardBgCls = isNavy ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-slate-50 border-slate-200';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="JEE Mains Study Suite"
      data-testid="jee-mains-modal"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-3xl max-h-[86vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${surfaceCls}`}
      >
        {/* Header */}
        <div
          className={`px-5 py-3.5 border-b flex items-center justify-between gap-4 shrink-0 ${
            isNavy ? 'border-white/10' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#2563EB] text-white inline-flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold tracking-tight">JEE Mains Study Suite</h2>
              <p className={`text-xs ${mutedCls}`}>
                NTA CBT timer (+4 / -1 tracker), formula sheets, and quick OMR practice
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close JEE Mains suite"
            className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors ${
              isNavy ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className={`px-5 pt-2.5 pb-2 border-b flex items-center gap-1.5 shrink-0 ${
            isNavy ? 'border-white/10 bg-[#12161E]' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <button
            type="button"
            data-testid="jee-tab-timer"
            onClick={() => setActiveTab('timer')}
            className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              activeTab === 'timer'
                ? 'bg-[#2563EB] text-white'
                : isNavy
                  ? 'text-slate-300 hover:bg-white/[0.08]'
                  : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Mock Timer &amp; +4/-1</span>
          </button>
          <button
            type="button"
            data-testid="jee-tab-formulas"
            onClick={() => setActiveTab('formulas')}
            className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              activeTab === 'formulas'
                ? 'bg-[#2563EB] text-white'
                : isNavy
                  ? 'text-slate-300 hover:bg-white/[0.08]'
                  : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Formulas &amp; Constants</span>
          </button>
          <button
            type="button"
            data-testid="jee-tab-practice"
            onClick={() => setActiveTab('practice')}
            className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              activeTab === 'practice'
                ? 'bg-[#2563EB] text-white'
                : isNavy
                  ? 'text-slate-300 hover:bg-white/[0.08]'
                  : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>OMR &amp; PYQ Tags</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'timer' && (
            <div className="space-y-5">
              {/* Exam Clock Display */}
              <div className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-4 ${cardBgCls}`}>
                <div>
                  <div className={`text-xs font-medium ${mutedCls}`}>Exam Clock</div>
                  <div
                    data-testid="jee-modal-clock"
                    className="mt-1 text-4xl font-mono font-semibold tracking-tight tabular-nums"
                  >
                    {formatExamClock(timerSeconds)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="jee-timer-toggle-btn"
                    onClick={onToggleTimer}
                    className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      timerRunning
                        ? 'bg-amber-600 hover:bg-amber-500 text-white'
                        : 'bg-[#2563EB] hover:bg-blue-500 text-white'
                    }`}
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{timerRunning ? 'Pause' : 'Start Timer'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetTimer}
                    className={`h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      isNavy ? 'bg-white/10 hover:bg-white/15' : 'bg-slate-200 hover:bg-slate-300'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    data-testid="jee-pin-hud-btn"
                    onClick={onTogglePinnedHud}
                    className={`h-9 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                      pinnedHudOpen
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : isNavy
                          ? 'border-white/15 hover:bg-white/10 text-slate-200'
                          : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{pinnedHudOpen ? 'Mini Bar Pinned' : 'Pin Mini Bar'}</span>
                  </button>
                </div>
              </div>

              {/* Presets */}
              <div className="space-y-2">
                <div className={`text-xs font-semibold ${mutedCls}`}>Practice Presets</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {JEE_EXAM_PRESETS.map((preset) => {
                    const selected = timerPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onSelectPreset(preset)}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          selected
                            ? 'border-[#2563EB] bg-blue-500/10'
                            : `${cardBgCls} hover:border-blue-400/50`
                        }`}
                      >
                        <div className="text-xs font-semibold">{preset.label}</div>
                        <div className={`text-[11px] mt-0.5 ${mutedCls}`}>{preset.description}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* NTA +4 / -1 Score Tracker */}
              <div className={`rounded-xl border p-4 space-y-3 ${cardBgCls}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold">NTA Marking Tracker (+4 / -1)</div>
                    <div className={`text-xs mt-0.5 ${mutedCls}`}>
                      Log questions as you solve mock PDFs or PYQ sets
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-right font-mono tabular-nums">
                    <div>
                      <div className={`text-[11px] ${mutedCls}`}>Score</div>
                      <div data-testid="jee-score-value" className="text-lg font-bold text-blue-400">
                        {scoreMetrics.marks}
                      </div>
                    </div>
                    <div>
                      <div className={`text-[11px] ${mutedCls}`}>Accuracy</div>
                      <div className="text-lg font-bold">{scoreMetrics.accuracyPct}%</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="jee-add-correct-btn"
                    onClick={() => onRecordScore('correct')}
                    className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+4 Correct ({score.correct})</span>
                  </button>
                  <button
                    type="button"
                    data-testid="jee-add-wrong-btn"
                    onClick={() => onRecordScore('wrong')}
                    className="h-9 px-3.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Minus className="w-3.5 h-3.5" />
                    <span>-1 Wrong ({score.wrong})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecordScore('skip')}
                    className={`h-9 px-3 rounded-lg text-xs font-medium ${
                      isNavy ? 'bg-white/10 hover:bg-white/15' : 'bg-slate-200 hover:bg-slate-300'
                    }`}
                  >
                    Skip ({score.skipped})
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecordScore('reset')}
                    className={`ml-auto h-9 px-3 rounded-lg text-xs font-medium ${mutedCls} hover:underline`}
                  >
                    Reset Score
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'formulas' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${mutedCls}`} />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search chapter or formula (e.g. Gauss, Nernst, Conic)..."
                    className={`w-full h-9 pl-8 pr-3 rounded-lg border text-xs outline-none ${
                      isNavy
                        ? 'bg-white/[0.05] border-white/12 text-white placeholder:text-slate-500 focus:border-blue-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {SUBJECT_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSubjectFilter(tab.id)}
                      className={`h-8 px-2.5 rounded-lg text-xs font-medium transition-colors ${
                        subjectFilter === tab.id
                          ? 'bg-[#2563EB] text-white'
                          : isNavy
                            ? 'bg-white/[0.05] text-slate-300 hover:bg-white/10'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Formula Cards */}
              <div className="space-y-3">
                {filteredCards.map((card) => {
                  const isStamped = stampedCardId === card.id;
                  return (
                    <div key={card.id} className={`rounded-xl border p-4 space-y-2.5 ${cardBgCls}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold">{card.chapter}</div>
                          <div className={`text-[11px] mt-0.5 capitalize ${mutedCls}`}>
                            {card.subject} · {card.weightage}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`stamp-formula-${card.id}`}
                          onClick={() => {
                            onStampFormulaCard(card);
                            setStampedCardId(card.id);
                            setTimeout(() => setStampedCardId((c) => (c === card.id ? null : c)), 1400);
                          }}
                          className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                            isStamped
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#2563EB] hover:bg-blue-500 text-white'
                          }`}
                        >
                          {isStamped ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                          <span>{isStamped ? 'Added to Page' : 'Add to Page'}</span>
                        </button>
                      </div>

                      <pre
                        className={`text-xs font-mono whitespace-pre-wrap leading-relaxed ${
                          isNavy ? 'text-slate-200' : 'text-slate-700'
                        }`}
                      >
                        {formatJeeFormulaCardForPage(card)
                          .split('\n')
                          .slice(1)
                          .join('\n')}
                      </pre>
                    </div>
                  );
                })}
                {filteredCards.length === 0 && (
                  <div className={`text-center py-8 text-xs ${mutedCls}`}>
                    No matching formulas found. Try another keyword or subject tab.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'practice' && (
            <div className="space-y-5">
              {/* Quick Study Tag Stickers */}
              <div className="space-y-2.5">
                <div>
                  <h3 className="text-xs font-semibold">Drop Quick Study &amp; Mistake Tags onto Current Page</h3>
                  <p className={`text-xs mt-0.5 ${mutedCls}`}>
                    Tag tricky questions, concept gaps, or silly mistakes directly while reviewing solutions.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {JEE_TAG_PRESETS.map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      data-testid={`jee-tag-${tag.id}`}
                      onClick={() => {
                        onStampTagNote(tag.label, tag.color);
                        onClose();
                      }}
                      className="h-9 px-3.5 rounded-lg text-xs font-semibold text-slate-900 border border-black/15 shadow-xs hover:brightness-95 transition-all"
                      style={{ backgroundColor: tag.color }}
                    >
                      + {tag.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interactive Quick 15-Question OMR Sheet */}
              <div className={`rounded-xl border p-4 space-y-3 ${cardBgCls}`}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold">Quick OMR Practice Strip (Q1 – Q15)</h3>
                    <p className={`text-xs ${mutedCls}`}>
                      Bubble answers while reading a JEE mock PDF in Split Screen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onResetOmr}
                    className={`h-7 px-2.5 rounded-md text-xs font-medium ${
                      isNavy ? 'bg-white/10 hover:bg-white/15' : 'bg-slate-200 hover:bg-slate-300'
                    }`}
                  >
                    Clear Bubbles
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {Array.from({ length: 15 }, (_, idx) => {
                    const qNum = idx + 1;
                    const chosen = omrAnswers[qNum];
                    return (
                      <div
                        key={qNum}
                        className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                          isNavy ? 'border-white/10 bg-[#12161E]' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <span className="text-xs font-mono font-semibold tabular-nums w-6">
                          Q{qNum}
                        </span>
                        <div className="flex items-center gap-1">
                          {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                            const active = chosen === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => onSetOmrAnswer(qNum, active ? null : opt)}
                                className={`w-6 h-6 rounded-full text-[11px] font-semibold transition-colors ${
                                  active
                                    ? 'bg-[#2563EB] text-white'
                                    : isNavy
                                      ? 'bg-white/10 text-slate-300 hover:bg-white/20'
                                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
