import * as THREE from 'three';
import { kit, makeDevice, slab, studio, type DeviceModel } from '../../website/src/app/art/models';

/** Os aparelhos que só a app tem. Os outros vêm do site. */
const EXTRA: Record<string, () => DeviceModel> = {
  tablet: () =>
    build([0.75, 0.18], ({ g, body, satin, blk, led, add }) => {
      const p = new THREE.Group();
      p.position.y = 1.12;
      g.add(p);
      add(slab(1.62, 2.14, 0.11, 0.16, 0.045), body, 0, 0, 0, 0, 0, 0, p);
      add(slab(0.34, 0.34, 0.05, 0.1, 0.02), satin, -0.52, 0.78, 0.06, 0, 0, 0, p);
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 32), blk, -0.52, 0.8, 0.1, Math.PI / 2, 0, 0, p);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), led, -0.42, 0.68, 0.09, Math.PI / 2, 0, 0, p);
    }),
  console: () =>
    build([0.62, 0.62], ({ body, satin, blk, led, add }) => {
      add(slab(1.12, 2, 1.12, 0.08, 0.05), body, 0, 1.05, 0);
      add(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 48), blk, 0, 2.05, 0);
      for (let i = 0; i < 4; i++)
        add(new THREE.TorusGeometry(0.1 + i * 0.09, 0.018, 8, 40), satin, 0, 2.08, 0, Math.PI / 2);
      add(slab(0.05, 0.62, 0.03, 0.02, 0.008), blk, -0.36, 0.66, 0.565);
      add(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 32), led, -0.36, 1.78, 0.565, Math.PI / 2);
    }),
  handheld: () =>
    build([1.2, 0.3], ({ g, body, satin, blk, led, add }) => {
      const p = new THREE.Group();
      p.position.y = 0.72;
      p.rotation.x = -0.24;
      g.add(p);
      add(slab(1.62, 1.04, 0.13, 0.05, 0.03), satin, 0, 0, 0, 0, 0, 0, p);
      add(slab(1.5, 0.92, 0.03, 0.04, 0.01), blk, 0, 0, 0.065, 0, 0, 0, p);
      add(new THREE.CircleGeometry(0.15, 40), led, 0, 0.06, 0.083, 0, 0, 0, p);
      [-1, 1].forEach((k) => {
        add(slab(0.44, 1.06, 0.18, 0.2, 0.06), body, k * 1.02, 0, 0, 0, 0, 0, p);
        add(new THREE.CylinderGeometry(0.095, 0.075, 0.1, 28), blk, k * 1.02, k * -0.24, 0.13, Math.PI / 2, 0, 0, p);
        [[0, 0.1], [0, -0.1], [0.1, 0], [-0.1, 0]].forEach(([x, y]) =>
          add(new THREE.CylinderGeometry(0.036, 0.036, 0.05, 18), blk, k * 1.02 + x, k * 0.16 + y, 0.1, Math.PI / 2, 0, 0, p),
        );
      });
    }),
  camera: () =>
    build([0.6, 0.6], ({ g, body, satin, blk, led, add }) => {
      add(new THREE.CylinderGeometry(0.62, 0.68, 0.1, 56), body, 0, 0.06, 0);
      add(new THREE.CylinderGeometry(0.1, 0.13, 0.62, 28), satin, 0, 0.4, 0);
      const p = new THREE.Group();
      p.position.y = 1.28;
      p.rotation.x = 0.12;
      g.add(p);
      add(new THREE.SphereGeometry(0.72, 56, 40), body, 0, 0, 0, 0, 0, 0, p);
      add(new THREE.CylinderGeometry(0.5, 0.56, 0.16, 56), blk, 0, 0, 0.56, Math.PI / 2, 0, 0, p);
      add(new THREE.TorusGeometry(0.3, 0.045, 16, 56), satin, 0, 0, 0.65, 0, 0, 0, p);
      add(new THREE.SphereGeometry(0.24, 36, 24), blk, 0, 0, 0.55, 0, 0, 0, p);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 18), led, 0, -0.4, 0.645, Math.PI / 2, 0, 0, p);
    }),
  bulb: () =>
    build([0.4, 0.4], ({ body, satin, blk, add }) => {
      const line = [[0, 2.3], [0.3, 2.25], [0.56, 2.08], [0.72, 1.82], [0.74, 1.52], [0.62, 1.24], [0.44, 1.02], [0.33, 0.82], [0.31, 0.62]];
      const curve = new THREE.SplineCurve(line.map(([x, y]) => new THREE.Vector2(x, y)));
      const glass = new THREE.LatheGeometry(curve.getPoints(48).reverse(), 72);
      add(glass, body);
      add(new THREE.CylinderGeometry(0.32, 0.29, 0.12, 40), satin, 0, 0.58, 0);
      for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.255, 0.04, 12, 44), satin, 0, 0.48 - i * 0.095, 0, Math.PI / 2 + 0.06);
      add(new THREE.CylinderGeometry(0.24, 0.2, 0.38, 36), satin, 0, 0.34, 0);
      add(new THREE.CylinderGeometry(0.12, 0.08, 0.1, 28), blk, 0, 0.1, 0);
    }),
  cube: () =>
    build([0.72, 0.72], ({ body, satin, led, add }) => {
      add(slab(1.36, 1.36, 1.36, 0.16, 0.1), satin, 0, 0.72, 0);
      add(slab(0.86, 0.86, 0.86, 0.12, 0.07), body, 0, 1.92, 0, 0, 0.55);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20), led, -0.46, 0.28, 0.685, Math.PI / 2);
    }),
  orb: () =>
    build([0.62, 0.62], ({ body, add }) => {
      const geometry = new THREE.SphereGeometry(0.94, 96, 72);
      const at = geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(at, i);
        const k = 1 + 0.07 * Math.sin(v.x * 2.6 + v.y * 1.7) + 0.06 * Math.sin(v.y * 3.1 - v.z * 2.2);
        at.setXYZ(i, v.x * k, v.y * k, v.z * k);
      }
      geometry.computeVertexNormals();
      add(geometry, body, 0, 1.08, 0);
    }),
};

function build(foot: [number, number], make: (k: ReturnType<typeof kit>) => void): DeviceModel {
  const k = kit();
  make(k);
  return { group: k.g, color: k.u.uCol, led: k.led, foot, scale: 1 };
}

/** Nome na app, modelo e o ângulo (à volta, em altura) que melhor o mostra. */
const KINDS: [string, () => DeviceModel, [number, number]][] = [
  ['router', () => makeDevice('router'), [0.35, 0.42]],
  ['laptop', () => makeDevice('laptop'), [0.5, 0.33]],
  ['tv', () => makeDevice('tv'), [0.45, 0.14]],
  ['phone', () => makeDevice('phone'), [0.5, 0.12]],
  ['tablet', EXTRA['tablet'], [0.5, 0.14]],
  ['printer', () => makeDevice('printer'), [0.55, 0.3]],
  ['nas', () => makeDevice('nas'), [0.55, 0.24]],
  ['board', () => makeDevice('homelab'), [0.75, 0.55]],
  ['ps5', () => makeDevice('ps5'), [0.7, 0.16]],
  ['console', EXTRA['console'], [0.55, 0.42]],
  ['handheld', EXTRA['handheld'], [0.4, 0.2]],
  ['camera', EXTRA['camera'], [0.45, 0.16]],
  ['bulb', EXTRA['bulb'], [0.4, 0.14]],
  ['cube', EXTRA['cube'], [0.6, 0.36]],
  ['orb', EXTRA['orb'], [0.4, 0.2]],
];

const PX = 512;
/** Na rede: a câmara do site (altura, distância), um quadrado com SPAN de lado e o chão a GROUND da altura. */
const ELEVATION = 0.74;
const DISTANCE = 23.5;
const SPAN = 4.6;
const GROUND = 0.62;

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(PX, PX, false);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const light = { dark: studio(renderer, true), light: studio(renderer, false) };
type Theme = keyof typeof light;

const blank = () => Object.assign(document.createElement('canvas'), { width: PX, height: PX });

function shoot(object: THREE.Object3D, camera: THREE.Camera, theme: Theme, exposure: number): HTMLCanvasElement {
  const scene = new THREE.Scene();
  scene.environment = light[theme];
  scene.add(object);
  renderer.toneMappingExposure = exposure;
  renderer.render(scene, camera);
  const canvas = blank();
  canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
  return canvas;
}

function portrait(model: DeviceModel, [around, up]: [number, number], theme: Theme): HTMLCanvasElement {
  const box = new THREE.Box3().setFromObject(model.group);
  const c = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const tall = size.y > size.x * 1.5;
  const distance = (size.length() / 2 / Math.sin((11 * Math.PI) / 180)) * (tall ? 1 : 0.9);
  const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 60);
  camera.position.set(
    c.x + Math.sin(around) * Math.cos(up) * distance,
    c.y + Math.sin(up) * distance,
    c.z + Math.cos(around) * Math.cos(up) * distance,
  );
  camera.lookAt(c);
  return shoot(model.group, camera, theme, theme === 'dark' ? 1.3 : 0.95);
}

function onFloor(kind: string, model: DeviceModel, turn: number, theme: Theme): HTMLCanvasElement {
  const camera = new THREE.PerspectiveCamera((2 * Math.atan(SPAN / 2 / DISTANCE) * 180) / Math.PI, 1, 0.1, 100);
  camera.position.set(0, Math.sin(ELEVATION) * DISTANCE, Math.cos(ELEVATION) * DISTANCE);
  camera.lookAt(0, 0, 0);
  camera.setViewOffset(PX, PX, 0, (0.5 - GROUND) * PX, PX, PX);
  camera.updateMatrixWorld();

  const { group } = model;
  const tilted = kind === 'phone' || kind === 'tablet';
  const lift = tilted ? 0.17 : 0.05;
  const place = (sign: 1 | -1) => {
    group.scale.set(model.scale, sign * model.scale, model.scale);
    group.position.y = sign * lift;
    group.rotation.set(tilted ? -0.16 * sign : 0, 0, tilted ? -0.1 * sign : 0);
    const holder = new THREE.Group();
    holder.rotation.y = turn;
    holder.add(group);
    return shoot(holder, camera, theme, theme === 'dark' ? 1.35 : 1.02);
  };

  const canvas = blank();
  const ctx = canvas.getContext('2d')!;
  // Reflexo no chão, a desaparecer com a distância.
  const mirror = place(-1);
  const fade = mirror.getContext('2d')!;
  fade.globalCompositeOperation = 'destination-in';
  const gradient = fade.createLinearGradient(0, GROUND * PX - 30, 0, PX * 0.98);
  gradient.addColorStop(0, '#000');
  gradient.addColorStop(1, '#0000');
  fade.fillStyle = gradient;
  fade.fillRect(0, 0, PX, PX);
  ctx.globalAlpha = theme === 'dark' ? 0.32 : 0.24;
  ctx.drawImage(mirror, 0, 0);

  // Sombra de contacto.
  ctx.globalAlpha = theme === 'dark' ? 0.75 : 0.5;
  ctx.filter = `blur(${PX * 0.022}px)`;
  ctx.beginPath();
  const [w, d] = [model.foot[0] * 1.04, model.foot[1] * 1.04];
  for (const [x, z] of [[-w, -d], [w, -d], [w, d], [-w, d]]) {
    const p = new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).project(camera);
    ctx.lineTo(((p.x + 1) / 2) * PX, ((1 - p.y) / 2) * PX);
  }
  ctx.fillStyle = '#050608';
  ctx.fill();
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  ctx.drawImage(place(1), 0, 0);
  group.position.y = 0;
  group.rotation.set(0, 0, 0);
  group.scale.setScalar(1);
  group.removeFromParent();
  return canvas;
}

let count = 0;
async function save(name: string, canvas: HTMLCanvasElement, theme: Theme) {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.86));
  await fetch(`/${name}.webp`, { method: 'POST', body: blob });
  document.getElementById(theme)!.append(canvas);
  document.getElementById('state')!.textContent = `${++count} imagens`;
}

await document.fonts.load('600 40px "Mona Sans Variable"');
for (const [kind, make, angle] of KINDS) {
  const model = make();
  for (const theme of ['dark', 'light'] as const) {
    for (const state of ['plain', 'color', 'risk'] as const) {
      model.color.value = +(state === 'color');
      model.led.color.set(state === 'risk' ? 0xff4a38 : 0xffffff);
      await save(`${kind}-${theme}-${state}`, portrait(model, angle, theme), theme);
      if (state === 'risk') continue;
      await save(`${kind}-${theme}-${state}-left`, onFloor(kind, model, 0.4, theme), theme);
      await save(`${kind}-${theme}-${state}-right`, onFloor(kind, model, -0.36, theme), theme);
    }
  }
}
document.getElementById('state')!.textContent = `pronto: ${count} imagens`;
