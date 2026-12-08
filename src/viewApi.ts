import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';

/** 供 UI（工具列）呼叫的 3D 視窗指令，由 Viewport 內部註冊 */
export const viewApi: {
  capture: () => string | null;
  reset: () => void;
  zoom: (factor: number) => void;
} = {
  capture: () => null,
  reset: () => {},
  zoom: () => {},
};

export function zoomCamera(camera: THREE.Camera, controls: OrbitImpl, factor: number) {
  const dir = camera.position.clone().sub(controls.target).multiplyScalar(factor);
  camera.position.copy(controls.target).add(dir);
  controls.update();
}
