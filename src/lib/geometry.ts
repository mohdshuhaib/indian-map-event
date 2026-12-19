import type { Point, TargetGeometry } from "@/types/quiz";

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 1200;

function distance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function distanceToSegment(p: Point, v: Point, w: Point): number {
  const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
  if (l2 === 0) return distance(p, v);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return distance(p, {
    x: v.x + t * (w.x - v.x),
    y: v.y + t * (w.y - v.y),
  });
}

export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function minDistanceToEdges(point: Point, points: Point[], closed: boolean): number {
  if (points.length === 0) return Infinity;
  if (points.length === 1) return distance(point, points[0]);
  let minDist = Infinity;
  const limit = closed ? points.length : points.length - 1;
  for (let i = 0; i < limit; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const d = distanceToSegment(point, a, b);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

function getBoundingBox(points: Point[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  return { minX, minY, maxX, maxY, width, height, area: width * height };
}

function samplePolyline(points: Point[], samplesPerSegment = 6): Point[] {
  if (points.length === 0) return [];
  if (points.length === 1) return [points[0]];
  const sampled: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      sampled.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });
    }
  }
  sampled.push(points[points.length - 1]);
  return sampled;
}

function sampleTargetGeometry(geometry: TargetGeometry): {
  samples: Point[];
  bboxArea: number;
} {
  if (geometry.type === "circle") {
    const samples: Point[] = [{ x: geometry.cx, y: geometry.cy }];
    const ringPoints = 12;
    for (let i = 0; i < ringPoints; i++) {
      const angle = (i / ringPoints) * Math.PI * 2;
      samples.push({
        x: geometry.cx + Math.cos(angle) * geometry.r * 0.6,
        y: geometry.cy + Math.sin(angle) * geometry.r * 0.6,
      });
    }
    const bboxArea = (geometry.r * 2) ** 2;
    return { samples, bboxArea };
  }

  if (geometry.type === "polyline") {
    const samples = samplePolyline(geometry.points, 10);
    const bbox = getBoundingBox(geometry.points);
    return { samples, bboxArea: Math.max(bbox.area, 2500) };
  }

  // polygon: sample perimeter + interior grid points
  const closedRing =
    geometry.points.length > 2
      ? [...geometry.points, geometry.points[0]]
      : geometry.points;
  const samples = samplePolyline(closedRing, 4);
  const bbox = getBoundingBox(geometry.points);

  const cols = 4;
  const rows = 4;
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      const pt = {
        x: bbox.minX + (bbox.width * c) / (cols + 1),
        y: bbox.minY + (bbox.height * r) / (rows + 1),
      };
      if (pointInPolygon(pt, geometry.points)) {
        samples.push(pt);
      }
    }
  }

  return { samples, bboxArea: Math.max(bbox.area, 2500) };
}

/**
 * Evaluates whether a participant's click/tap hits the target geometry.
 * Generous tolerance is applied so smartboard/touch taps near cities/zones pass fairly.
 */
export function evaluateClick(
  clickPoint: Point,
  geometry: TargetGeometry,
  tolerance = 28
): boolean {
  if (geometry.type === "circle") {
    const dist = distance(clickPoint, { x: geometry.cx, y: geometry.cy });
    return dist <= geometry.r + tolerance * 0.45;
  }

  if (geometry.type === "polygon") {
    if (pointInPolygon(clickPoint, geometry.points)) return true;
    return minDistanceToEdges(clickPoint, geometry.points, true) <= tolerance;
  }

  if (geometry.type === "polyline") {
    return minDistanceToEdges(clickPoint, geometry.points, false) <= tolerance;
  }

  return false;
}

/**
 * Evaluates whether a participant's freehand closed-loop drawing covers the target feature.
 * Rejects excessively huge boxes covering the whole map while remaining forgiving for hand drawing.
 */
export function evaluateDraw(
  drawnPoints: Point[],
  geometry: TargetGeometry,
  tolerance = 32
): { isCorrect: boolean; overlapRatio: number } {
  if (drawnPoints.length < 3) {
    return { isCorrect: false, overlapRatio: 0 };
  }

  const drawnBBox = getBoundingBox(drawnPoints);
  const { samples, bboxArea: targetBBoxArea } = sampleTargetGeometry(geometry);

  if (samples.length === 0) {
    return { isCorrect: false, overlapRatio: 0 };
  }

  // Reject excessively huge shapes covering too much of the map (1000x1200 = 1,200,000)
  const maxReasonableArea = Math.min(440000, Math.max(180000, targetBBoxArea * 8));
  if (drawnBBox.area > maxReasonableArea) {
    return { isCorrect: false, overlapRatio: 0 };
  }

  const edgeBuffer = Math.max(16, tolerance * 0.65);
  let matched = 0;

  for (const sample of samples) {
    if (
      pointInPolygon(sample, drawnPoints) ||
      minDistanceToEdges(sample, drawnPoints, true) <= edgeBuffer
    ) {
      matched++;
    }
  }

  // Also check if any point of the participant's drawn shape lies inside a target polygon
  if (matched === 0 && geometry.type === "polygon") {
    for (const pt of drawnPoints) {
      if (pointInPolygon(pt, geometry.points)) {
        matched = 1;
        break;
      }
    }
  }

  const overlapRatio = matched / samples.length;
  return {
    isCorrect: matched >= 1,
    overlapRatio,
  };
}

/**
 * Deterministic shuffle using FNV-1a hash + Mulberry32 PRNG.
 * Ensures question order stays consistent if the page is refreshed mid-attempt.
 */
export function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }

  let seed = h >>> 0;
  const rand = () => {
    seed += 0x6d2b79f5;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
