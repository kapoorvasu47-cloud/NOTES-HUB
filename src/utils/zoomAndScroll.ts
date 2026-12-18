export const MIN_WORKSPACE_ZOOM = 0.15;
export const MAX_WORKSPACE_ZOOM = 8.0;

/**
 * Clamps and preserves 4-decimal zoom precision so small mouse-wheel or trackpad
 * adjustments never vanish into rounding quantization.
 */
export function clampPrecisionZoom(raw: number): number {
  if (!Number.isFinite(raw)) return 1;
  const clamped = Math.max(MIN_WORKSPACE_ZOOM, Math.min(MAX_WORKSPACE_ZOOM, raw));
  return Number(clamped.toFixed(4));
}

/**
 * Computes responsive wheel zoom multiplier for Ctrl/Meta+Wheel or pinch-to-zoom.
 * Mouse wheel notches (delta >= 30px) scale briskly (~32–42% per notch) so zooming
 * feels immediate rather than sluggish.
 */
export function computeWheelZoomFactor(deltaY: number, deltaMode = 0): number {
  const modeScale = deltaMode === 1 ? 28 : deltaMode === 2 ? 160 : 1;
  const normalized = Math.max(-160, Math.min(160, deltaY * modeScale));
  const isDiscreteWheel = Math.abs(normalized) >= 28;
  const sensitivity = isDiscreteWheel ? 0.0038 : 0.0028;
  const rawFactor = Math.exp(-normalized * sensitivity);
  return Math.max(0.62, Math.min(1.58, rawFactor));
}

/**
 * Moderates rapid discrete mouse-wheel scrolling so vertical/horizontal page
 * navigation feels controlled and readable instead of jumping too fast.
 */
export function moderateWheelScrollDelta(
  deltaX: number,
  deltaY: number,
  deltaMode = 0
): { dx: number; dy: number } {
  const modeScale = deltaMode === 1 ? 22 : deltaMode === 2 ? 260 : 1;
  const rawX = deltaX * modeScale;
  const rawY = deltaY * modeScale;

  const damp = (val: number): number => {
    const abs = Math.abs(val);
    if (abs < 0.5) return 0;
    // Gentle damping: fine trackpad scrolls stay ~0.78x, big wheel flicks calm down ~0.52x
    const scale = abs >= 45 ? 0.52 : 0.78;
    const capped = Math.min(140, abs * scale);
    return Math.sign(val) * capped;
  };

  return {
    dx: damp(rawX),
    dy: damp(rawY),
  };
}

/**
 * Steps zoom smoothly upward or downward by an intuitive percentage increment.
 */
export function stepZoomLevel(currentZoom: number, direction: -1 | 1): number {
  const step = currentZoom >= 2 ? 0.25 : currentZoom >= 1 ? 0.2 : 0.15;
  return clampPrecisionZoom(currentZoom + direction * step);
}
