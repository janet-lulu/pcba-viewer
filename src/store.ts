import { create } from 'zustand';
import type { LayerNode, PaletteItem, Project, Shape, Vec3 } from './types';
import { getModelUrl } from './models';
import { SAMPLE_POLYGON } from './polygon';

export interface SketchState {
  key: number;
  kind: '2d' | '3d';
  shapeId: string | null;
  points: [number, number][];
}

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'local';

interface Bounds { center: Vec3; top: number; size: Vec3 }

interface State {
  // theme
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  // project & model
  currentProject: Project | null;
  projectListOpen: boolean;
  modelUrl: string;
  modelId: string;
  layers: LayerNode[];
  layerVisible: Record<string, boolean>;
  bounds: Bounds;
  // view
  wireframe: boolean;
  axes: boolean;
  grid: boolean;
  placeMode: boolean;
  gizmoMode: 'translate' | 'rotate' | 'scale';
  cursor: Vec3 | null;
  fps: number;
  // shapes
  shapes: Shape[];
  selectedId: string | null;
  past: Shape[][];
  future: Shape[][];
  lastKey: string | null;
  lastTime: number;
  saveStatus: SaveStatus;
  savedShapes: Shape[] | null; // 最近一次儲存/載入的快照，用來判斷 undo 後是否回到已儲存狀態
  savedVia: 'saved' | 'local';
  markSaved: (via: 'saved' | 'local') => void;

  openProject: (p: Project, via?: 'saved' | 'local') => void;
  closeProject: () => void;
  renameCurrentProject: (name: string) => void;
  setLayers: (l: LayerNode[], b: Bounds) => void;
  toggleLayer: (id: string, visible: boolean) => void;
  setAllLayers: (visible: boolean) => void;
  set: (p: Partial<State>) => void;

  loadShapes: (s: Shape[]) => void;
  addShape: (item: PaletteItem, points?: [number, number][]) => void;
  updateShape: (id: string, patch: Partial<Shape>, key?: string) => void;
  updateParams: (id: string, patch: Partial<Shape['params']>, key?: string) => void;
  removeShape: (id: string) => void;
  duplicateShape: (id: string) => void;
  select: (id: string | null) => void;
  undo: () => void;
  redo: () => void;

  sketch: SketchState | null;
  openSketchForNew: (kind: '2d' | '3d') => void;
  openSketchForEdit: (shapeId: string) => void;
  closeSketch: () => void;
  finishSketch: (points: [number, number][]) => void;
}

const MAX_HISTORY = 100;
const COALESCE_MS = 700;

const defaults = (item: PaletteItem): Pick<Shape, 'type' | 'params' | 'name' | 'color' | 'opacity'> => {
  const is2d = item.kind === '2d';
  const t = is2d ? 0.1 : 5;
  switch (item.type) {
    case 'circle': return { type: 'circle', params: { radius: 4, height: t }, name: 'Circle', color: '#7cc4ff', opacity: 0.9 };
    case 'rect':
      return item.variant === 'square'
        ? { type: 'rect', params: { width: 8, depth: 8, height: t }, name: 'Square', color: '#7cc4ff', opacity: 0.9 }
        : { type: 'rect', params: { width: 12, depth: 6, height: t }, name: 'Rectangle', color: '#7cc4ff', opacity: 0.9 };
    case 'sphere': return { type: 'sphere', params: { radius: 3 }, name: 'Sphere', color: '#2f8cff', opacity: 0.85 };
    case 'cylinder': return { type: 'cylinder', params: { radius: 3, height: 6 }, name: 'Cylinder', color: '#2f8cff', opacity: 0.85 };
    case 'box':
      return item.variant === 'cube'
        ? { type: 'box', params: { width: 6, depth: 6, height: 6 }, name: 'Cube', color: '#2f8cff', opacity: 0.85 }
        : { type: 'box', params: { width: 10, depth: 6, height: 4 }, name: 'Cuboid', color: '#2f8cff', opacity: 0.85 };
    default:
      return {
        type: 'polygon',
        params: { points: [[0, 0], [10, 0], [12, 6], [5, 10], [-2, 5]], height: is2d ? 0.1 : 3 },
        name: 'Polygon',
        color: is2d ? '#7cc4ff' : '#2f8cff',
        opacity: 0.85,
      };
  }
};

// 歷史：寫入前先把「目前 shapes」推入 past；相同 key 在短時間內合併成一筆
function commit(s: State, shapes: Shape[], key?: string): Partial<State> {
  const now = Date.now();
  const coalesce = key && key === s.lastKey && now - s.lastTime < COALESCE_MS;
  return {
    shapes,
    past: coalesce ? s.past : [...s.past, s.shapes].slice(-MAX_HISTORY),
    future: [],
    lastKey: key ?? null,
    lastTime: now,
    saveStatus: 'dirty',
  };
}

const savedTheme = localStorage.getItem('pcba-theme') === 'light' ? 'light' : 'dark';
document.documentElement.setAttribute('data-theme', savedTheme);

export const useStore = create<State>((set, get) => ({
  theme: savedTheme,
  toggleTheme: () =>
    set((s) => {
      const next = s.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('pcba-theme', next);
      document.documentElement.setAttribute('data-theme', next);
      return { theme: next };
    }),
  currentProject: null,
  projectListOpen: true,
  modelUrl: getModelUrl('pcba-demo'),
  modelId: 'pcba-demo',
  layers: [],
  layerVisible: {},
  bounds: { center: [0, 0, 0], top: 0, size: [100, 10, 70] },
  wireframe: false,
  axes: true,
  grid: true,
  placeMode: false,
  gizmoMode: 'translate',
  cursor: null,
  fps: 0,
  shapes: [],
  selectedId: null,
  past: [],
  future: [],
  lastKey: null,
  lastTime: 0,
  saveStatus: 'idle',
  savedShapes: null,
  savedVia: 'saved',
  sketch: null,
  markSaved: (via) => set((s) => ({ saveStatus: via, savedVia: via, savedShapes: s.shapes })),

  set: (p) => set(p),
  openProject: (p, via = 'saved') =>
    set({
      currentProject: p,
      projectListOpen: false,
      modelUrl: getModelUrl(p.modelId),
      modelId: p.modelId,
      layers: [],
      layerVisible: {},
      shapes: p.shapes,
      savedShapes: p.shapes,
      savedVia: via,
      saveStatus: p.shapes.length ? via : 'idle',
      selectedId: null,
      past: [],
      future: [],
      lastKey: null,
      placeMode: false,
      sketch: null,
    }),
  closeProject: () =>
    set({
      currentProject: null,
      projectListOpen: true,
      shapes: [],
      savedShapes: null,
      selectedId: null,
      past: [],
      future: [],
      saveStatus: 'idle',
      placeMode: false,
      sketch: null,
    }),
  renameCurrentProject: (name) =>
    set((s) => (s.currentProject ? { currentProject: { ...s.currentProject, name } } : {})),
  setLayers: (layers, bounds) => set({ layers, bounds }),
  toggleLayer: (id, visible) =>
    set((s) => {
      const m = { ...s.layerVisible };
      const setTree = (n: LayerNode) => {
        m[n.id] = visible;
        n.children.forEach(setTree);
      };
      const findAndApply = (list: LayerNode[], ancestors: LayerNode[]): boolean => {
        for (const n of list) {
          if (n.id === id) {
            setTree(n);
            if (visible) ancestors.forEach((a) => (m[a.id] = true));
            return true;
          }
          if (findAndApply(n.children, [...ancestors, n])) return true;
        }
        return false;
      };
      if (!findAndApply(s.layers, [])) m[id] = visible;
      return { layerVisible: m };
    }),
  setAllLayers: (visible) =>
    set((s) => {
      const m: Record<string, boolean> = {};
      const walk = (n: LayerNode) => { m[n.id] = visible; n.children.forEach(walk); };
      s.layers.forEach(walk);
      return { layerVisible: m };
    }),

  loadShapes: (shapes) => set({ shapes, savedShapes: shapes, past: [], future: [], selectedId: null, saveStatus: 'saved', lastKey: null }),

  addShape: (item, points) => {
    const s = get();
    const d = defaults(item);
    if (points && d.type === 'polygon') d.params = { ...d.params, points };
    const n = s.shapes.length;
    const shape: Shape = {
      id: crypto.randomUUID(),
      kind: item.kind,
      ...d,
      name: `${d.name}_${n + 1}`,
      position: [s.bounds.center[0] + s.bounds.size[0] * 0.2 + (n % 5) * 4, s.bounds.top, s.bounds.center[2] + s.bounds.size[2] * 0.3 - Math.floor(n / 5) * 5],
      rotation: [0, 0, 0],
      visible: true,
    };
    set({ ...commit(s, [...s.shapes, shape]), selectedId: shape.id });
  },

  updateShape: (id, patch, key) => {
    const s = get();
    set(commit(s, s.shapes.map((x) => (x.id === id ? { ...x, ...patch } : x)), key));
  },
  updateParams: (id, patch, key) => {
    const s = get();
    set(commit(s, s.shapes.map((x) => (x.id === id ? { ...x, params: { ...x.params, ...patch } } : x)), key));
  },
  removeShape: (id) => {
    const s = get();
    set({ ...commit(s, s.shapes.filter((x) => x.id !== id)), selectedId: s.selectedId === id ? null : s.selectedId });
  },
  duplicateShape: (id) => {
    const s = get();
    const src = s.shapes.find((x) => x.id === id);
    if (!src) return;
    const copy: Shape = {
      ...JSON.parse(JSON.stringify(src)),
      id: crypto.randomUUID(),
      name: src.name + '_copy',
      position: [src.position[0] + 3, src.position[1], src.position[2] + 3],
    };
    set({ ...commit(s, [...s.shapes, copy]), selectedId: copy.id });
  },
  select: (id) => set({ selectedId: id }),

  undo: () => {
    const s = get();
    if (!s.past.length) return;
    const prev = s.past[s.past.length - 1];
    set({
      shapes: prev, past: s.past.slice(0, -1), future: [s.shapes, ...s.future], lastKey: null,
      saveStatus: prev === s.savedShapes ? s.savedVia : 'dirty',
      selectedId: prev.some((x) => x.id === s.selectedId) ? s.selectedId : null,
    });
  },
  redo: () => {
    const s = get();
    if (!s.future.length) return;
    const next = s.future[0];
    set({
      shapes: next, future: s.future.slice(1), past: [...s.past, s.shapes], lastKey: null,
      saveStatus: next === s.savedShapes ? s.savedVia : 'dirty',
      selectedId: next.some((x) => x.id === s.selectedId) ? s.selectedId : null,
    });
  },

  openSketchForNew: (kind) =>
    set({ sketch: { key: Date.now(), kind, shapeId: null, points: SAMPLE_POLYGON } }),
  openSketchForEdit: (shapeId) => {
    const sh = get().shapes.find((x) => x.id === shapeId);
    if (!sh) return;
    set({
      sketch: {
        key: Date.now(),
        kind: sh.kind,
        shapeId,
        points: sh.params.points?.length ? sh.params.points : SAMPLE_POLYGON,
      },
    });
  },
  closeSketch: () => set({ sketch: null }),
  finishSketch: (points) => {
    const sk = get().sketch;
    if (!sk) return;
    if (sk.shapeId) get().updateParams(sk.shapeId, { points });
    else get().addShape({ kind: sk.kind, type: 'polygon' }, points);
    set({ sketch: null });
  },
}));
