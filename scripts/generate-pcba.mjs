// 產生含命名圖層的範例 PCBA GLB -> public/models/pcba-demo.glb  (單位：mm，Y 軸向上，板子頂面 y = 1.6)
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mkdirSync, writeFileSync } from 'node:fs';

// GLTFExporter 在 Node 需要 FileReader
globalThis.FileReader = class {
  readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); }); }
  readAsDataURL(b) {
    b.arrayBuffer().then((r) => {
      this.result = 'data:' + (b.type || 'application/octet-stream') + ';base64,' + Buffer.from(r).toString('base64');
      this.onloadend?.();
    });
  }
};

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
const M = {
  pcb: mat('#1f7a3a', { roughness: 0.8 }),
  copper: mat('#c8923a', { metalness: 0.8, roughness: 0.35 }),
  silk: mat('#f2f2f2', { roughness: 0.9 }),
  cap: mat('#8a5a2b'),
  capBlue: mat('#2a4b9b'),
  ic: mat('#1a1a1a', { roughness: 0.5 }),
  pin: mat('#c0c0c0', { metalness: 0.9, roughness: 0.3 }),
  conn: mat('#d9d9d9'),
  res: mat('#b8a47a'),
  hole: mat('#0b0b0b'),
};
const T = 1.6; // 板厚
const W = 100, D = 70;

const root = new THREE.Group();
root.name = 'PCBA';
const named = (obj, name) => ((obj.name = name), obj);
const box = (w, h, d, m, name, x, y, z) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return named(o, name);
};

// 基板
const pcb = box(W, T, D, M.pcb, 'PCB_Substrate', 0, T / 2, 0);
root.add(pcb);

// 銅箔層
const copper = new THREE.Group(); copper.name = 'Copper_Top';
[[-30, -10, 30, 0.6], [10, 5, 40, 0.6], [-5, 20, 50, 0.6], [25, -22, 25, 0.6]].forEach(([x, z, l, w], i) => {
  copper.add(box(l, 0.05, w, M.copper, `Trace_${i + 1}`, x, T + 0.025, z));
  copper.add(box(w, 0.05, l * 0.5, M.copper, `Trace_${i + 1}b`, x + l / 2, T + 0.025, z + l / 4));
});
root.add(copper);

// 絲印層
const silk = new THREE.Group(); silk.name = 'Silkscreen';
silk.add(box(96, 0.03, 0.4, M.silk, 'Silk_Border_Top', 0, T + 0.015, -33));
silk.add(box(96, 0.03, 0.4, M.silk, 'Silk_Border_Bottom', 0, T + 0.015, 33));
silk.add(box(0.4, 0.03, 66, M.silk, 'Silk_Border_Left', -48, T + 0.015, 0));
silk.add(box(0.4, 0.03, 66, M.silk, 'Silk_Border_Right', 48, T + 0.015, 0));
root.add(silk);

// 晶片
const ics = new THREE.Group(); ics.name = 'ICs';
const addIC = (name, x, z, w, d, h, pins) => {
  const g = new THREE.Group(); g.name = name;
  g.add(box(w, h, d, M.ic, `${name}_Body`, x, T + h / 2 + 0.2, z));
  const pg = new THREE.Group(); pg.name = `${name}_Pins`;
  for (let i = 0; i < pins; i++) {
    const px = x - w / 2 + (w * (i + 0.5)) / pins;
    pg.add(box(0.4, 0.2, 1.2, M.pin, `${name}_PinA${i + 1}`, px, T + 0.1, z - d / 2 - 0.4));
    pg.add(box(0.4, 0.2, 1.2, M.pin, `${name}_PinB${i + 1}`, px, T + 0.1, z + d / 2 + 0.4));
  }
  g.add(pg);
  ics.add(g);
};
addIC('IC_U1', -10, -5, 14, 14, 2, 8);
addIC('IC_U2', 20, 15, 10, 8, 1.6, 6);
addIC('IC_U3', -35, 18, 8, 6, 1.4, 5);
root.add(ics);

// 電容
const caps = new THREE.Group(); caps.name = 'Capacitors';
[[-30, -22], [-22, -22], [-14, -22], [35, 0], [35, 8], [5, 25]].forEach(([x, z], i) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 5, 24), i % 2 ? M.cap : M.capBlue);
  c.position.set(x, T + 2.5, z);
  caps.add(named(c, `Capacitor_C${i + 1}`));
});
root.add(caps);

// 電阻
const res = new THREE.Group(); res.name = 'Resistors';
for (let i = 0; i < 5; i++) res.add(box(3.2, 1, 1.6, M.res, `Resistor_R${i + 1}`, -40 + i * 5, T + 0.5, -2 + (i % 2) * 6));
root.add(res);

// 連接器
const conns = new THREE.Group(); conns.name = 'Connectors';
conns.add(box(8, 6, 30, M.conn, 'Connector_J1_USB', 44, T + 3, -5));
conns.add(box(25, 8.5, 6, M.conn, 'Connector_J2_Header', 0, T + 4.25, -29));
root.add(conns);

// 安裝孔
const holes = new THREE.Group(); holes.name = 'Mounting_Holes';
[[-45, -30], [45, -30], [-45, 30], [45, 30]].forEach(([x, z], i) => {
  const h = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.1, 24), M.hole);
  h.position.set(x, T + 0.06, z);
  holes.add(named(h, `Hole_H${i + 1}`));
});
root.add(holes);

const scene = new THREE.Scene();
scene.add(root);
const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
mkdirSync('public/models', { recursive: true });
writeFileSync('public/models/pcba-demo.glb', Buffer.from(glb));
console.log('wrote public/models/pcba-demo.glb', glb.byteLength, 'bytes');
