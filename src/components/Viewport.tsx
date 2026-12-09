import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  OrbitControls, TransformControls, GizmoHelper, GizmoViewport, Grid, Edges, useGLTF, Environment,
} from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { useStore } from '../store';
import { buildGeometry, DEG } from '../geometry';
import { scalePolygon } from '../polygon';
import type { LayerNode, Shape } from '../types';
import { viewApi, zoomCamera } from '../viewApi';

const toLayer = (o: THREE.Object3D, counter: { n: number }): LayerNode => {
  if (!o.name) o.name = `Unnamed_${++counter.n}`; // 圖層一定要有名稱
  return {
    id: o.uuid,
    name: o.name,
    isMesh: (o as THREE.Mesh).isMesh === true,
    children: o.children.map((c) => toLayer(c, counter)),
  };
};

/** 命中點 + 法線 -> 形狀 position / rotation(deg)，讓形狀 +Y 對齊表面法線 */
function placeAt(e: ThreeEvent<MouseEvent>) {
  const n = e.face ? e.face.normal.clone().transformDirection(e.object.matrixWorld).normalize() : new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  const eu = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return {
    position: [r(e.point.x), r(e.point.y), r(e.point.z)] as [number, number, number],
    rotation: [r(eu.x / DEG), r(eu.y / DEG), r(eu.z / DEG)] as [number, number, number],
  };
}

function Model() {
  const url = useStore((s) => s.modelUrl);
  const { scene } = useGLTF(url);
  const visibleMap = useStore((s) => s.layerVisible);
  const wireframe = useStore((s) => s.wireframe);
  const setLayers = useStore((s) => s.setLayers);
  const root = useMemo(() => scene, [scene]);

  useEffect(() => {
    const counter = { n: 0 };
    const layers = root.children.map((c) => toLayer(c, counter));
    const box = new THREE.Box3().setFromObject(root);
    const c = box.getCenter(new THREE.Vector3());
    const sz = box.getSize(new THREE.Vector3());
    setLayers(layers, { center: [c.x, c.y, c.z], top: box.max.y, size: [sz.x, sz.y, sz.z] });
    viewApi.reset();
  }, [root, setLayers]);

  useEffect(() => {
    root.traverse((o) => {
      if (visibleMap[o.uuid] !== undefined) o.visible = visibleMap[o.uuid];
    });
  }, [root, visibleMap]);

  useEffect(() => {
    root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      (Array.isArray(m) ? m : [m]).forEach((x) => ((x as THREE.MeshStandardMaterial).wireframe = wireframe));
    });
  }, [root, wireframe]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return;
    const s = useStore.getState();
    e.stopPropagation();
    if (s.placeMode && s.selectedId) s.updateShape(s.selectedId, placeAt(e));
    else s.select(null);
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => useStore.getState().set({ cursor: [e.point.x, e.point.y, e.point.z] });

  return <primitive object={root} onClick={onClick} onPointerMove={onMove} onPointerOut={() => useStore.getState().set({ cursor: null })} />;
}

function ShapeMesh({ shape }: { shape: Shape }) {
  const selected = useStore((s) => s.selectedId === shape.id);
  const placeMode = useStore((s) => s.placeMode);
  const gizmoMode = useStore((s) => s.gizmoMode);
  const wireframe = useStore((s) => s.wireframe);
  const [obj, setObj] = useState<THREE.Mesh | null>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => () => {
    if (hovered) document.body.style.cursor = '';
  }, [hovered]);

  const key = JSON.stringify([shape.kind, shape.type, shape.params]);
  const geometry = useMemo(() => buildGeometry(shape), [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => geometry.dispose(), [geometry]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4) return;
    e.stopPropagation();
    const s = useStore.getState();
    if (s.placeMode && s.selectedId && s.selectedId !== shape.id) s.updateShape(s.selectedId, placeAt(e));
    else s.select(shape.id);
  };

  const commit = () => {
    if (!obj) return;
    const r = (v: number) => Math.round(v * 1000) / 1000;
    if (gizmoMode === 'scale') {
      const sx = obj.scale.x;
      const sy = obj.scale.y;
      const sz = obj.scale.z;
      obj.scale.set(1, 1, 1);
      if (Math.abs(sx - 1) < 1e-4 && Math.abs(sy - 1) < 1e-4 && Math.abs(sz - 1) < 1e-4) return;
      const rMin = (v: number) => Math.max(0.05, r(v));
      const p = shape.params;
      const xzChanged = Math.abs(sx - 1) >= 1e-4 || Math.abs(sz - 1) >= 1e-4;
      const yChanged = shape.kind === '3d' && Math.abs(sy - 1) >= 1e-4;
      const xzFactor = Math.abs(sx - 1) >= Math.abs(sz - 1) ? sx : sz;
      const patch: Partial<Shape['params']> = {};
      switch (shape.type) {
        case 'sphere': {
          const f = yChanged && !xzChanged ? sy : xzFactor;
          patch.radius = rMin((p.radius ?? 3) * f);
          break;
        }
        case 'circle':
        case 'cylinder':
          if (xzChanged) patch.radius = rMin((p.radius ?? 3) * xzFactor);
          if (yChanged) patch.height = rMin((p.height ?? 5) * sy);
          break;
        case 'rect':
        case 'box':
          if (Math.abs(sx - 1) >= 1e-4) patch.width = rMin((p.width ?? 6) * sx);
          if (Math.abs(sz - 1) >= 1e-4) patch.depth = rMin((p.depth ?? 6) * sz);
          if (yChanged) patch.height = rMin((p.height ?? 5) * sy);
          break;
        case 'polygon':
          if (xzChanged && p.points?.length) patch.points = scalePolygon(p.points, Math.max(0.05, xzFactor));
          if (yChanged) patch.height = rMin((p.height ?? 3) * sy);
          break;
      }
      if (Object.keys(patch).length) useStore.getState().updateParams(shape.id, patch);
      return;
    }
    useStore.getState().updateShape(shape.id, {
      position: [r(obj.position.x), r(obj.position.y), r(obj.position.z)],
      rotation: [r(obj.rotation.x / DEG), r(obj.rotation.y / DEG), r(obj.rotation.z / DEG)],
    });
  };

  if (!shape.visible) return null;
  return (
    <>
      <mesh
        ref={setObj}
        geometry={geometry}
        position={shape.position}
        rotation={[shape.rotation[0] * DEG, shape.rotation[1] * DEG, shape.rotation[2] * DEG]}
        onClick={onClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
          document.body.style.cursor = '';
        }}
        raycast={selected && placeMode ? () => null : undefined}
      >
        <meshStandardMaterial
          color={shape.color}
          transparent={shape.opacity < 1}
          opacity={shape.opacity}
          wireframe={wireframe}
          polygonOffset
          polygonOffsetFactor={-2}
          roughness={0.5}
        />
        {(selected || hovered) && <Edges color={selected ? '#ffffff' : '#60a5fa'} threshold={20} />}
      </mesh>
      {selected && obj && (
        <TransformControls
          object={obj}
          mode={gizmoMode}
          size={0.8}
          showY={gizmoMode !== 'scale' || shape.kind === '3d'}
          onMouseUp={commit}
        />
      )}
    </>
  );
}

function Scene() {
  const shapes = useStore((s) => s.shapes);
  const axes = useStore((s) => s.axes);
  const grid = useStore((s) => s.grid);
  const theme = useStore((s) => s.theme);
  const { camera, gl, scene, controls } = useThree();
  const bounds = useStore((s) => s.bounds);
  const frames = useRef({ n: 0, t: performance.now() });

  useEffect(() => {
    viewApi.capture = () => {
      const g = scene.getObjectByName('__axes');
      gl.render(scene, camera);
      void g;
      return gl.domElement.toDataURL('image/png');
    };
    viewApi.reset = () => {
      const [sx, , sz] = useStore.getState().bounds.size;
      const c = useStore.getState().bounds.center;
      const d = Math.max(sx, sz) * 1.1;
      const c3 = controls as unknown as OrbitImpl | null;
      camera.position.set(c[0] + d * 0.7, c[1] + d * 0.8, c[2] + d * 0.9);
      c3?.target.set(c[0], c[1], c[2]);
      c3?.update();
    };
    viewApi.zoom = (f) => controls && zoomCamera(camera, controls as unknown as OrbitImpl, f);
  }, [camera, gl, scene, controls]);

  useEffect(() => viewApi.reset(), [bounds, controls]);

  useFrame(() => {
    frames.current.n++;
    const now = performance.now();
    if (now - frames.current.t > 500) {
      useStore.getState().set({ fps: Math.round((frames.current.n * 1000) / (now - frames.current.t)) });
      frames.current = { n: 0, t: now };
    }
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[80, 150, 60]} intensity={1.4} />
      <Environment preset="city" />
      <Model />
      {shapes.map((s) => <ShapeMesh key={s.id} shape={s} />)}
      {grid && <Grid args={[400, 400]} cellSize={5} sectionSize={25} fadeDistance={500} cellColor={theme === 'light' ? '#cbd5e1' : '#2a3340'} sectionColor={theme === 'light' ? '#94a3b8' : '#3d4b5e'} infiniteGrid />}
      {axes && <axesHelper name="__axes" args={[40]} />}
      <OrbitControls makeDefault enableDamping={false} maxDistance={2000} />
      {axes && (
        <GizmoHelper alignment="bottom-left" margin={[70, 70]}>
          <GizmoViewport labelColor={theme === 'light' ? '#0f172a' : 'white'} axisHeadScale={0.9} />
        </GizmoHelper>
      )}
    </>
  );
}

export default function Viewport() {
  const theme = useStore((s) => s.theme);
  return (
    <Canvas
      camera={{ position: [90, 90, 110], fov: 45, near: 0.5, far: 5000 }}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      onPointerMissed={() => useStore.getState().select(null)}
      dpr={[1, 2]}
    >
      <color attach="background" args={[theme === 'light' ? '#e8eef5' : '#161b22']} />
      <Scene />
    </Canvas>
  );
}
