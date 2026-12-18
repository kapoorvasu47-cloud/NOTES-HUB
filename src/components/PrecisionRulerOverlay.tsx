import React, { useRef } from 'react';
import { RotateCcw, RotateCw, X } from 'lucide-react';
import {
  normalizeRulerAngle,
  type RulerState,
} from '../utils/rulerGeometry';

interface PrecisionRulerOverlayProps {
  workspaceRef: React.RefObject<HTMLDivElement | null>;
  ruler: RulerState;
  onChange: (next: RulerState) => void;
  onClose: () => void;
}

export const PrecisionRulerOverlay: React.FC<PrecisionRulerOverlayProps> = React.memo(({
  workspaceRef,
  ruler,
  onChange,
  onClose,
}) => {
  const dragRef = useRef<{
    mode: 'move' | 'rotate';
    startClientX: number;
    startClientY: number;
    origCenterX: number;
    origCenterY: number;
    startPointerAngleDeg: number;
    origAngleDeg: number;
  } | null>(null);

  if (!ruler.open) return null;

  const handlePointerDown = (
    e: React.PointerEvent<HTMLDivElement | HTMLButtonElement>,
    mode: 'move' | 'rotate'
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    e.preventDefault();
    const wsRect = workspaceRef.current?.getBoundingClientRect();
    const cx = (wsRect?.left ?? 0) + ruler.centerX;
    const cy = (wsRect?.top ?? 0) + ruler.centerY;
    const pointerAngle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origCenterX: ruler.centerX,
      origCenterY: ruler.centerY,
      startPointerAngleDeg: pointerAngle,
      origAngleDeg: ruler.angleDeg,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement | HTMLButtonElement>) => {
    const meta = dragRef.current;
    if (!meta) return;
    e.stopPropagation();

    if (meta.mode === 'move') {
      const ws = workspaceRef.current;
      const maxW = ws ? ws.clientWidth - 40 : 1200;
      const maxH = ws ? ws.clientHeight - 40 : 800;
      const nextX = Math.max(40, Math.min(maxW, meta.origCenterX + (e.clientX - meta.startClientX)));
      const nextY = Math.max(40, Math.min(maxH, meta.origCenterY + (e.clientY - meta.startClientY)));
      onChange({ ...ruler, centerX: Math.round(nextX), centerY: Math.round(nextY) });
      return;
    }

    const wsRect = workspaceRef.current?.getBoundingClientRect();
    const cx = (wsRect?.left ?? 0) + ruler.centerX;
    const cy = (wsRect?.top ?? 0) + ruler.centerY;
    const currentAngle = (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
    const delta = currentAngle - meta.startPointerAngleDeg;
    let nextDeg = normalizeRulerAngle(meta.origAngleDeg + delta);
    // Gentle magnetic snap to 0°, ±45°, ±90° within 2°
    for (const anchor of [0, 45, -45, 90, -90, 180]) {
      if (Math.abs(nextDeg - anchor) <= 2) {
        nextDeg = anchor === 180 ? 0 : anchor;
        break;
      }
    }
    onChange({ ...ruler, angleDeg: nextDeg });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement | HTMLButtonElement>) => {
    if (!dragRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
  };

  const tickCount = Math.floor(ruler.length / 10);

  return (
    <div
      data-testid="precision-ruler-overlay"
      style={{
        left: 0,
        top: 0,
        width: `${ruler.length}px`,
        height: `${ruler.thickness}px`,
        transform: `translate3d(${Math.round(ruler.centerX - ruler.length / 2)}px, ${Math.round(ruler.centerY - ruler.thickness / 2)}px, 0) rotate(${ruler.angleDeg}deg)`,
        transformOrigin: 'center center',
      }}
      className="absolute z-25 select-none pointer-events-auto touch-none will-change-transform"
    >
      {/* Matte precision aluminum/slate straightedge body */}
      <div
        onPointerDown={(e) => handlePointerDown(e, 'move')}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        title="Drag to move · Draw along the top edge with Pen for straight lines"
        className="relative w-full h-full rounded-md bg-[#181C24]/90 backdrop-blur-md border border-slate-400/35 shadow-[0_10px_28px_rgba(0,0,0,0.4)] cursor-grab active:cursor-grabbing flex items-center justify-between px-2.5 overflow-hidden"
      >
        {/* Top edge calibration ticks */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-3.5 pointer-events-none flex items-start"
        >
          {Array.from({ length: tickCount }).map((_, idx) => {
            const isMajor = idx % 5 === 0;
            const isMid = idx % 5 !== 0 && idx % 2 === 0;
            return (
              <div
                key={idx}
                style={{ width: '10px' }}
                className="shrink-0 flex flex-col items-start"
              >
                <span
                  className={`block w-px ${
                    isMajor
                      ? 'h-3 bg-cyan-300/85'
                      : isMid
                        ? 'h-2 bg-slate-300/60'
                        : 'h-1.5 bg-slate-400/35'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Left quick-angle controls */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center gap-1 pt-2.5 z-10"
        >
          <button
            type="button"
            onClick={() => onChange({ ...ruler, angleDeg: normalizeRulerAngle(ruler.angleDeg - 15) })}
            aria-label="Rotate ruler counter-clockwise 15 degrees"
            title="Rotate -15°"
            className="h-6 w-6 rounded bg-white/10 hover:bg-white/20 text-slate-200 inline-flex items-center justify-center transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...ruler, angleDeg: normalizeRulerAngle(ruler.angleDeg + 15) })}
            aria-label="Rotate ruler clockwise 15 degrees"
            title="Rotate +15°"
            className="h-6 w-6 rounded bg-white/10 hover:bg-white/20 text-slate-200 inline-flex items-center justify-center transition-colors"
          >
            <RotateCw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onChange({ ...ruler, angleDeg: 0 })}
            title="Reset angle to 0°"
            className="h-6 px-1.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-mono tabular-nums text-cyan-300"
          >
            {ruler.angleDeg}°
          </button>
        </div>

        {/* Center label */}
        <span className="pt-2.5 text-[10px] font-medium tracking-wide uppercase text-slate-300/80 pointer-events-none hidden sm:inline">
          Draw Along Top Edge
        </span>

        {/* Right drag-to-rotate handle & close */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center gap-1 pt-2.5 z-10"
        >
          <button
            type="button"
            data-testid="ruler-rotate-knob"
            onPointerDown={(e) => handlePointerDown(e, 'rotate')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            aria-label="Drag to rotate ruler angle"
            title="Drag to rotate angle"
            className="h-6 px-2 rounded bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/40 text-cyan-200 text-[10px] font-medium cursor-ew-resize"
          >
            Tilt
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide precision ruler"
            title="Close Ruler"
            className="h-6 w-6 rounded bg-white/10 hover:bg-red-500/30 text-slate-300 hover:text-white inline-flex items-center justify-center transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
});
