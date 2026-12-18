import React from 'react';
import { BookOpen, FileText, Star } from 'lucide-react';
import type { CoverStyle } from '../types/notes';

interface CoverArtworkProps {
  title: string;
  subtitle?: string;
  metaText?: string;
  coverColor: string;
  coverStyle?: CoverStyle;
  isPdf?: boolean;
  isNavy?: boolean;
  compact?: boolean;
  upright?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (e: React.MouseEvent) => void;
}

export const CoverArtwork: React.FC<CoverArtworkProps> = ({
  title,
  subtitle,
  metaText,
  coverColor,
  coverStyle = 'classic-spine',
  isPdf = false,
  isNavy = true,
  compact = false,
  upright = false,
  isFavorite = false,
  onToggleFavorite,
}) => {
  const bg = isPdf ? (isNavy ? '#2B303B' : '#F1F5F9') : coverColor;
  const isLightCover = isPdf && !isNavy;

  if (upright) {
    return (
      <div
        className="relative w-full aspect-[3/4] rounded-r-xl rounded-l-[4px] flex flex-col justify-between overflow-hidden shadow-[0_8px_22px_rgba(0,0,0,0.28)] border border-white/12 select-none"
        style={{ backgroundColor: bg }}
      >
        {/* Spine crease */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-2.5 bg-black/22 border-r border-white/12 z-10"
        />

        {/* Cover Style Decorative Elements */}
        {!isPdf && coverStyle === 'linen-band' && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 right-3.5 w-2.5 bg-white/18 border-x border-white/15"
          />
        )}

        {!isPdf && coverStyle === 'leather-framed' && (
          <span
            aria-hidden="true"
            className="absolute inset-2 left-4 rounded-[4px] border border-dashed border-amber-200/45 pointer-events-none"
          />
        )}

        {!isPdf && coverStyle === 'academic-grid' && (
          <span
            aria-hidden="true"
            className="absolute inset-0 left-2.5 opacity-22 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)',
              backgroundSize: '14px 14px',
            }}
          />
        )}

        {!isPdf && coverStyle === 'minimal-editorial' && (
          <span
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[44%] bg-black/18 border-t border-white/15 pointer-events-none"
          />
        )}

        {!isPdf && coverStyle === 'botanical-duo' && (
          <>
            <span
              aria-hidden="true"
              className="absolute -right-5 -top-5 w-16 h-16 rounded-full bg-white/12 pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute right-4 -bottom-6 w-14 h-14 rounded-full bg-black/15 pointer-events-none"
            />
          </>
        )}

        {!isPdf && coverStyle === 'midnight-foil' && (
          <span
            aria-hidden="true"
            className="absolute inset-2 left-4 rounded-[3px] border border-amber-300/50 pointer-events-none"
          />
        )}

        {!isPdf && coverStyle === 'kraft-field' && (
          <>
            <span
              aria-hidden="true"
              className="absolute top-3 left-5 right-3 h-px bg-white/25 pointer-events-none"
            />
            <span
              aria-hidden="true"
              className="absolute top-5 left-5 w-8 h-1 rounded-full bg-white/30 pointer-events-none"
            />
          </>
        )}

        {/* Top row: subtle label + optional Favorite star */}
        <div className="relative z-10 p-2.5 pl-4 flex items-start justify-between">
          {isPdf ? (
            <span
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${
                isLightCover ? 'bg-blue-100 text-blue-800' : 'bg-white/12 text-blue-200'
              }`}
            >
              <FileText className="w-2.5 h-2.5" />
              PDF
            </span>
          ) : (
            <span className="h-1" />
          )}

          {onToggleFavorite && (
            <span
              role="button"
              tabIndex={0}
              aria-label={isFavorite ? `Unfavorite ${title}` : `Favorite ${title}`}
              title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(e);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleFavorite(e as unknown as React.MouseEvent);
                }
              }}
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                isFavorite
                  ? 'bg-black/35 text-amber-300'
                  : 'bg-black/18 text-white/75 hover:bg-black/35 hover:text-white'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-amber-300' : ''}`} />
            </span>
          )}
        </div>

        {/* Center-top tactile title bar */}
        <div className="relative z-10 px-4 pl-5 my-auto">
          <div
            className={`rounded-md px-2.5 py-2 ${
              isPdf
                ? isLightCover
                  ? 'bg-white text-slate-900 border border-slate-200'
                  : 'bg-[#1B1E26]/90 text-white border border-white/10'
                : 'bg-[#FAF6E8]/92 text-slate-900 shadow-xs'
            }`}
          >
            <div className="text-[11px] font-bold leading-snug line-clamp-2">{title}</div>
            {subtitle && (
              <div
                className={`text-[9px] mt-0.5 truncate ${
                  isPdf && !isLightCover ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {subtitle}
              </div>
            )}
          </div>
        </div>

        {/* Bottom-right subtle ruled-lines icon matching reference library screenshot */}
        <div className="relative z-10 px-2.5 pb-2.5 pl-4 flex items-end justify-between">
          <span className="text-[9px] font-medium text-white/75 truncate max-w-[72%]">
            {metaText ?? ''}
          </span>
          <span
            aria-hidden="true"
            className="flex flex-col gap-[2.5px] opacity-45 shrink-0"
          >
            <span className="w-3.5 h-[1.5px] rounded-full bg-current text-slate-900 block" />
            <span className="w-3.5 h-[1.5px] rounded-full bg-current text-slate-900 block" />
            <span className="w-2.5 h-[1.5px] rounded-full bg-current text-slate-900 block" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full text-left flex flex-col justify-between overflow-hidden ${
        compact ? 'h-32 p-3 pl-6 rounded-xl' : 'h-40 p-4 pl-7'
      }`}
      style={{ backgroundColor: bg }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-3.5 bg-black/22 border-r border-white/12 z-10"
      />

      {!isPdf && coverStyle === 'linen-band' && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 right-5 w-3.5 bg-white/16 border-x border-white/15"
        />
      )}

      {!isPdf && coverStyle === 'leather-framed' && (
        <span
          aria-hidden="true"
          className="absolute inset-2.5 left-5 rounded-md border border-dashed border-amber-200/45 pointer-events-none"
        />
      )}

      {!isPdf && coverStyle === 'academic-grid' && (
        <span
          aria-hidden="true"
          className="absolute inset-0 left-3.5 opacity-22 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
      )}

      {!isPdf && coverStyle === 'minimal-editorial' && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1/2 bg-black/18 border-t border-white/15 pointer-events-none"
        />
      )}

      {!isPdf && coverStyle === 'botanical-duo' && (
        <>
          <span
            aria-hidden="true"
            className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-white/12 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute right-8 -bottom-8 w-20 h-20 rounded-full bg-black/15 pointer-events-none"
          />
        </>
      )}

      {!isPdf && coverStyle === 'midnight-foil' && (
        <span
          aria-hidden="true"
          className="absolute inset-2 left-5 rounded-sm border-2 border-amber-300/45 pointer-events-none"
        />
      )}

      {!isPdf && coverStyle === 'kraft-field' && (
        <>
          <span
            aria-hidden="true"
            className="absolute top-3 left-6 right-4 h-px bg-white/25 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute top-5 left-6 w-12 h-1 rounded-full bg-white/30 pointer-events-none"
          />
        </>
      )}

      <div className="relative z-10 flex items-center justify-between">
        <span
          className={`text-[11px] font-medium ${
            isPdf ? (isLightCover ? 'text-slate-600' : 'text-slate-300') : 'text-white/85'
          }`}
        >
          {subtitle}
        </span>
        {isPdf ? (
          <FileText className={`w-4 h-4 ${isLightCover ? 'text-blue-700' : 'text-blue-300'}`} />
        ) : (
          <BookOpen className="w-4 h-4 text-white/85" />
        )}
      </div>

      <div
        className={`relative z-10 rounded-lg px-3 py-2 ${
          isPdf
            ? isLightCover
              ? 'bg-white text-slate-900 border border-slate-200'
              : 'bg-[#1B1E26] text-white border border-white/10'
            : 'bg-[#FAF6E8] text-slate-900 shadow-xs'
        }`}
      >
        <div className="text-xs font-bold truncate">{title}</div>
        {metaText && <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">{metaText}</div>}
      </div>
    </div>
  );
};
