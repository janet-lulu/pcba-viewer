export type ShapeKind = '2d' | '3d';
export type ShapeType = 'circle' | 'rect' | 'sphere' | 'cylinder' | 'box' | 'polygon';
export type Vec3 = [number, number, number];

/**
 * 所有長度單位為 mm、角度單位為度。
 * 形狀局部座標：Y 軸為「法線/高度」方向，原點位於形狀底面（球體為底部接觸點），
 * 因此 position 即「形狀接觸零件表面的位置」。
 * 2D 形狀 = 貼在表面的薄片，params.height 即厚度。
 */
export interface ShapeParams {
  radius?: number;
  width?: number;
  depth?: number;
  height?: number; // 3D: 高度；2D: 厚度
  points?: [number, number][]; // polygon：局部 XZ 平面頂點 (mm)
}

export interface Shape {
  id: string;
  name: string;
  kind: ShapeKind;
  type: ShapeType;
  params: ShapeParams;
  position: Vec3;
  rotation: Vec3; // Euler XYZ (deg)
  color: string;
  opacity: number;
  visible: boolean;
}

export interface Project {
  id: string;
  name: string;
  modelId: string;
  unit: 'mm';
  shapes: Shape[];
  updatedAt: string;
}

export interface LayerNode {
  id: string; // three.js object uuid
  name: string;
  isMesh: boolean;
  children: LayerNode[];
}

export type PaletteItem = { kind: ShapeKind; type: ShapeType; variant?: 'square' | 'cube' | 'cuboid' };
