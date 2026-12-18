export interface RulerState {
  open: boolean;
  centerX: number;
  centerY: number;
  angleDeg: number;
  length: number;
  thickness: number;
}

export const DEFAULT_RULER_STATE: RulerState = {
  open: false,
  centerX: 460,
  centerY: 280,
  angleDeg: 0,
  length: 440,
  thickness: 52,
};

export interface RulerEdgeSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  ux: number;
  uy: number;
  nx: number;
  ny: number;
}

/**
 * Computes the top straightedge segment of a centered, rotated ruler in workspace coordinates.
 */
export function getRulerEdgeSegment(ruler: RulerState): RulerEdgeSegment {
  const rad = (ruler.angleDeg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  // Top edge normal points upward in local ruler frame (-sin, cos)
  const nx = Math.sin(rad);
  const ny = -Math.cos(rad);

  const halfLen = ruler.length / 2;
  const halfThick = ruler.thickness / 2;
  const topMidX = ruler.centerX + nx * halfThick;
  const topMidY = ruler.centerY + ny * halfThick;

  return {
    ax: topMidX - ux * halfLen,
    ay: topMidY - uy * halfLen,
    bx: topMidX + ux * halfLen,
    by: topMidY + uy * halfLen,
    ux,
    uy,
    nx,
    ny,
  };
}

export function normalizeRulerAngle(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a <= -180) a += 360;
  return Math.round(a);
}

/**
 * Projects a pointer coordinate onto the ruler's top straightedge if within thresholdPx.
 */
export function snapPointToRulerEdge(
  pt: { x: number; y: number },
  ruler: RulerState,
  thresholdPx = 24
): { x: number; y: number; snapped: boolean; distance: number } {
  if (!ruler.open) {
    return { x: pt.x, y: pt.y, snapped: false, distance: Infinity };
  }
  const edge = getRulerEdgeSegment(ruler);
  const vx = edge.bx - edge.ax;
  const vy = edge.by - edge.ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1) {
    return { x: pt.x, y: pt.y, snapped: false, distance: Infinity };
  }

  const rawT = ((pt.x - edge.ax) * vx + (pt.y - edge.ay) * vy) / lenSq;
  const clampedT = Math.max(0, Math.min(1, rawT));
  const projX = edge.ax + clampedT * vx;
  const projY = edge.ay + clampedT * vy;
  const distance = Math.hypot(pt.x - projX, pt.y - projY);

  if (distance <= thresholdPx && rawT >= -0.04 && rawT <= 1.04) {
    // Place ink nib 2px outside top straightedge for visual crispness
    return {
      x: projX + edge.nx * 2,
      y: projY + edge.ny * 2,
      snapped: true,
      distance,
    };
  }
  return { x: pt.x, y: pt.y, snapped: false, distance };
}
