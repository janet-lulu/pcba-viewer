export type Point2D = [number, number];

export function bbox(points: Point2D[]) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const min: Point2D = [Math.min(...xs), Math.min(...zs)];
  const max: Point2D = [Math.max(...xs), Math.max(...zs)];
  return {
    min,
    max,
    size: [max[0] - min[0], max[1] - min[1]] as Point2D,
    center: [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2] as Point2D,
  };
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** 將外框中心正規化到原點 (0, 0)，讓 3D 物件位置對齊形狀中心 */
export function centerPolygon(points: Point2D[]): Point2D[] {
  const { center } = bbox(points);
  return points.map(([x, z]) => [r3(x - center[0]), r3(z - center[1])]);
}

/** 依指定中心等比例縮放頂點（不改變高度） */
export function scalePolygonAt(points: Point2D[], center: Point2D, factor: number): Point2D[] {
  if (!points.length || !isFinite(factor) || factor <= 0) return points;
  return points.map(([x, z]) => [
    r3(center[0] + (x - center[0]) * factor),
    r3(center[1] + (z - center[1]) * factor),
  ]);
}

/** 依外框中心等比例縮放頂點（不改變高度） */
export function scalePolygon(points: Point2D[], factor: number): Point2D[] {
  if (!points.length || !isFinite(factor) || factor <= 0) return points;
  return scalePolygonAt(points, bbox(points).center, factor);
}

export function area(points: Point2D[]): number {
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    a += x1 * y2 - x2 * y1;
  }
  return a / 2;
}

const cross = (a: Point2D, b: Point2D, c: Point2D) =>
  (c[1] - a[1]) * (b[0] - a[0]) - (b[1] - a[1]) * (c[0] - a[0]);

const segmentsCross = (a: Point2D, b: Point2D, c: Point2D, d: Point2D) =>
  cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;

/** 偵測邊線是否自我交叉（避免 3D 擠出失敗） */
export function selfIntersects(points: Point2D[]): boolean {
  const n = points.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (segmentsCross(points[i], points[(i + 1) % n], points[j], points[(j + 1) % n])) return true;
    }
  }
  return false;
}

export const SAMPLE_POLYGON: Point2D[] = [
  [-8, -5],
  [6, -6],
  [10, 2],
  [3, 8],
  [-7, 5],
];
