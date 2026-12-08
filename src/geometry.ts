import * as THREE from 'three';
import type { Shape } from './types';

const MIN = 0.01;
const pos = (v: number | undefined, d: number) => (v !== undefined && isFinite(v) && v > MIN ? v : d);

export function buildGeometry(s: Shape): THREE.BufferGeometry {
  const p = s.params;
  let g: THREE.BufferGeometry;
  switch (s.type) {
    case 'sphere': {
      const r = pos(p.radius, 3);
      g = new THREE.SphereGeometry(r, 40, 24);
      g.translate(0, r, 0);
      break;
    }
    case 'cylinder':
    case 'circle': {
      const r = pos(p.radius, 3);
      const h = pos(p.height, s.kind === '2d' ? 0.1 : 5);
      g = new THREE.CylinderGeometry(r, r, h, 64);
      g.translate(0, h / 2, 0);
      break;
    }
    case 'box':
    case 'rect': {
      const h = pos(p.height, s.kind === '2d' ? 0.1 : 5);
      g = new THREE.BoxGeometry(pos(p.width, 6), h, pos(p.depth, 6));
      g.translate(0, h / 2, 0);
      break;
    }
    case 'polygon':
    default: {
      let pts = p.points && p.points.length >= 3 ? p.points : [[0, 0], [6, 0], [3, 5]];
      const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const h = pos(p.height, s.kind === '2d' ? 0.1 : 3);
      g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
      g.rotateX(-Math.PI / 2); // 擠出方向 Z -> Y；(x, y) -> (x, 0, -y)
      break;
    }
  }
  return g;
}

export const DEG = Math.PI / 180;
