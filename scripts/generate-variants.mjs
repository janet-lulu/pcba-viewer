// 產生另外兩片不同的範例 PCBA GLB：pcba-sensor（紅板感測器板）、pcba-power（黑板電源板）
// 單位 mm，Y 軸向上，板子頂面 y = 板厚。所有 node/mesh 皆有名稱。
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mkdirSync, writeFileSync } from 'node:fs';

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
const named = (o, n) => ((o.name = n), o);
const box = (w, h, d, m, name, x, y, z) => named(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), {}), name).translateX(x).translateY(y).translateZ(z);
const cyl = (r, h, m, name, x, y, z, seg = 24) => named(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m), name).translateX(x).translateY(y).translateZ(z);
const group = (name, ...kids) => { const g = new THREE.Group(); g.name = name; kids.forEach((k) => g.add(k)); return g; };

const common = {
  pin: mat('#c0c0c0', { metalness: 0.9, roughness: 0.3 }),
  copper: mat('#c8923a', { metalness: 0.8, roughness: 0.35 }),
  silk: mat('#f2f2f2', { roughness: 0.9 }),
  ic: mat('#1a1a1a', { roughness: 0.5 }),
  hole: mat('#0b0b0b'),
  metal: mat('#9aa3ad', { metalness: 0.9, roughness: 0.35 }),
};

function frame(W, D, T, pcbMat) {
  const pcb = box(W, T, D, pcbMat, 'PCB_Substrate', 0, T / 2, 0);
  const b = 0.4;
  const silk = group('Silkscreen',
    box(W - 4, 0.03, b, common.silk, 'Silk_Border_Top', 0, T + 0.015, -D / 2 + 2),
    box(W - 4, 0.03, b, common.silk, 'Silk_Border_Bottom', 0, T + 0.015, D / 2 - 2),
    box(b, 0.03, D - 4, common.silk, 'Silk_Border_Left', -W / 2 + 2, T + 0.015, 0),
    box(b, 0.03, D - 4, common.silk, 'Silk_Border_Right', W / 2 - 2, T + 0.015, 0));
  const holes = group('Mounting_Holes');
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) =>
    holes.add(cyl(1.6, 0.1, common.hole, `Hole_H${i + 1}`, sx * (W / 2 - 5), T + 0.06, sz * (D / 2 - 5), 24)));
  return { pcb, silk, holes };
}

const traces = (T, list) => group('Copper_Top', ...list.map(([x, z, w, d], i) => box(w, 0.05, d, common.copper, `Trace_${i + 1}`, x, T + 0.025, z)));

function qfp(name, x, z, size, h, T, pinsPerSide) {
  const g = group(name, box(size, h, size, common.ic, `${name}_Body`, x, T + h / 2 + 0.2, z));
  const pins = group(`${name}_Pins`);
  for (let i = 0; i < pinsPerSide; i++) {
    const o = -size / 2 + (size * (i + 0.5)) / pinsPerSide;
    pins.add(box(0.3, 0.2, 1.2, common.pin, `${name}_PinN${i + 1}`, x + o, T + 0.1, z - size / 2 - 0.6));
    pins.add(box(0.3, 0.2, 1.2, common.pin, `${name}_PinS${i + 1}`, x + o, T + 0.1, z + size / 2 + 0.6));
    pins.add(box(1.2, 0.2, 0.3, common.pin, `${name}_PinW${i + 1}`, x - size / 2 - 0.6, T + 0.1, z + o));
    pins.add(box(1.2, 0.2, 0.3, common.pin, `${name}_PinE${i + 1}`, x + size / 2 + 0.6, T + 0.1, z + o));
  }
  g.add(pins);
  return g;
}

// ---------- 感測器板（紅）----------
function sensorBoard() {
  const T = 1.2, W = 80, D = 55;
  const { pcb, silk, holes } = frame(W, D, T, mat('#b3262d', { roughness: 0.75 }));
  const root = group('PCBA_Sensor', pcb,
    traces(T, [[-15, -10, 40, 0.5], [10, 8, 30, 0.5], [-5, 18, 50, 0.5], [22, -12, 0.5, 25], [-28, 5, 0.5, 30]]), silk);
  root.add(group('ICs', qfp('MCU_U1', 0, 0, 10, 1.4, T, 8),
    group('Sensor_U2', box(4, 1.2, 4, common.ic, 'Sensor_U2_Body', -25, T + 0.8, -12))));
  const led = (c) => mat(c, { emissive: c, emissiveIntensity: 0.6 });
  root.add(group('LEDs',
    box(2, 0.8, 1.2, led('#33ff66'), 'LED_Green', 20, T + 0.4, -20),
    box(2, 0.8, 1.2, led('#ff3333'), 'LED_Red', 25, T + 0.4, -20),
    box(2, 0.8, 1.2, led('#3399ff'), 'LED_Blue', 30, T + 0.4, -20)));
  root.add(group('Crystal', box(7, 2.2, 3, common.metal, 'Crystal_Y1', 14, T + 1.1, 5)));
  const caps = group('Capacitors');
  [[-12, 15], [-6, 15], [0, 15], [6, 15]].forEach(([x, z], i) => caps.add(box(2, 1, 1.2, mat('#c9a66b'), `Capacitor_C${i + 1}`, x, T + 0.5, z)));
  root.add(caps);
  const hdr = group('Pin_Header_J1');
  for (let i = 0; i < 10; i++) hdr.add(box(1, 8, 1, common.pin, `HeaderPin_${i + 1}`, -22 + i * 2.54, T + 4, 22));
  hdr.add(box(26, 2.5, 2.5, mat('#111'), 'Header_Body', -22 + 11.43, T + 1.25, 22));
  root.add(hdr);
  root.add(group('Connectors', box(9, 3.5, 7, common.metal, 'Connector_J2_USB', -W / 2 + 6, T + 1.75, 8)));
  root.add(holes);
  return root;
}

// ---------- 電源板（黑）----------
function powerBoard() {
  const T = 2.0, W = 120, D = 80;
  const { pcb, silk, holes } = frame(W, D, T, mat('#1c1d24', { roughness: 0.85 }));
  const root = group('PCBA_Power', pcb,
    traces(T, [[-30, -20, 60, 3], [20, -20, 50, 3], [0, 10, 80, 3], [35, 25, 40, 2], [-40, 28, 30, 2]]), silk);
  const heat = group('Heatsink', box(30, 3, 18, common.metal, 'Heatsink_Base', -35, T + 1.5, 15));
  for (let i = 0; i < 9; i++) heat.add(box(1.2, 14, 18, common.metal, `Heatsink_Fin_${i + 1}`, -47 + i * 3, T + 10, 15));
  root.add(heat);
  const mos = group('MOSFETs');
  for (let i = 0; i < 3; i++) {
    mos.add(box(10, 14, 4.5, common.ic, `MOSFET_Q${i + 1}_Body`, -10 + i * 14, T + 7, -24));
    mos.add(box(10, 0.6, 5, common.metal, `MOSFET_Q${i + 1}_Tab`, -10 + i * 14, T + 14.3, -24));
    for (let p = 0; p < 3; p++) mos.add(box(0.8, 5, 0.5, common.pin, `MOSFET_Q${i + 1}_Lead${p + 1}`, -10 + i * 14 - 2.54 + p * 2.54, T + 2.5, -24 + 0.1));
  }
  root.add(mos);
  const ind = group('Inductors');
  [[20, 5], [38, 5]].forEach(([x, z], i) => {
    ind.add(cyl(9, 8, mat('#2b2b30'), `Inductor_L${i + 1}_Core`, x, T + 4, z, 40));
    ind.add(cyl(6, 8.4, mat('#b87333', { metalness: 0.8, roughness: 0.4 }), `Inductor_L${i + 1}_Winding`, x, T + 4, z, 40));
  });
  root.add(ind);
  const caps = group('Capacitors_Electrolytic');
  [[-5, 5], [4, 5], [-5, 15], [4, 15]].forEach(([x, z], i) => {
    caps.add(cyl(5, 12, mat('#1d3f8f'), `Capacitor_C${i + 1}`, x, T + 6, z, 32));
    caps.add(cyl(4.2, 0.2, common.metal, `Capacitor_C${i + 1}_Top`, x, T + 12.1, z, 32));
  });
  root.add(caps);
  const term = group('Terminal_Blocks');
  [[-50, -28], [50, -28]].forEach(([x, z], i) => {
    term.add(box(20, 10, 9, mat('#1f9d55'), `Terminal_J${i + 1}_Body`, x, T + 5, z));
    for (let s = 0; s < 3; s++) term.add(cyl(2, 1, common.metal, `Terminal_J${i + 1}_Screw${s + 1}`, x - 6 + s * 6, T + 10.5, z, 16));
  });
  root.add(term);
  root.add(group('ICs', qfp('PWM_U1', 40, -20, 8, 1.4, T, 6)));
  root.add(holes);
  return root;
}

mkdirSync('public/models', { recursive: true });
for (const [file, build] of [['pcba-sensor', sensorBoard], ['pcba-power', powerBoard]]) {
  const scene = new THREE.Scene();
  scene.add(build());
  const glb = await new GLTFExporter().parseAsync(scene, { binary: true });
  writeFileSync(`public/models/${file}.glb`, Buffer.from(glb));
  console.log('wrote', file, glb.byteLength);
}
