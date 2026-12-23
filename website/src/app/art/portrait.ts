import * as THREE from 'three';
import type { DeviceId } from '../demo/devices';
import { makeDevice, studio, type DeviceModel } from './models';

/** Ângulo (à volta, em altura) que melhor mostra cada aparelho. */
const ANGLES: Record<DeviceId, [number, number]> = {
  router: [0.35, 0.42],
  laptop: [0.5, 0.33],
  tv: [0.45, 0.14],
  phone: [0.5, 0.12],
  printer: [0.55, 0.3],
  nas: [0.55, 0.24],
  homelab: [0.75, 0.55],
  ps5: [0.7, 0.16],
};

export interface PortraitOptions {
  px: number;
  dark?: boolean;
  col?: number;
  /** Luzes a vermelho. */
  risk?: boolean;
  rotation?: number;
}

interface Studio {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  light: THREE.Texture;
  dark: THREE.Texture;
  models: Map<DeviceId, DeviceModel & { center: THREE.Vector3; radius: number }>;
}
let shared: Studio | undefined;

function open(): Studio {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  return {
    renderer,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(22, 1, 0.1, 60),
    light: studio(renderer, false),
    dark: studio(renderer, true),
    models: new Map(),
  };
}

/** Desenha um só aparelho num canvas 2D. Todos partilham o mesmo contexto WebGL. */
export function drawPortrait(target: HTMLCanvasElement, id: DeviceId, o: PortraitOptions): void {
  const { px } = o;
  if (!px) return;
  if (target.width !== px || target.height !== px) target.width = target.height = px;
  const s = (shared ??= open());
  let model = s.models.get(id);
  if (!model) {
    const made = makeDevice(id);
    const box = new THREE.Box3().setFromObject(made.group);
    model = {
      ...made,
      center: box.getCenter(new THREE.Vector3()),
      radius: box.getSize(new THREE.Vector3()).length() / 2,
    };
    s.models.set(id, model);
  }
  const size = s.renderer.getSize(new THREE.Vector2());
  if (size.x !== px || size.y !== px) s.renderer.setSize(px, px, false);
  s.scene.clear();
  s.scene.add(model.group);
  s.scene.environment = o.dark ? s.dark : s.light;
  s.renderer.toneMappingExposure = o.dark ? 1.3 : 0.95;
  model.color.value = o.col ?? 0;
  model.led.color.set(o.risk ? 0xff4a38 : 0xffffff);

  const [around, up] = ANGLES[id];
  const a = around + (o.rotation ?? 0);
  const tall = id === 'phone' || id === 'ps5';
  const distance = (model.radius / Math.sin((11 * Math.PI) / 180)) * (tall ? 1 : 0.9);
  const c = model.center;
  s.camera.position.set(
    c.x + Math.sin(a) * Math.cos(up) * distance,
    c.y + Math.sin(up) * distance,
    c.z + Math.cos(a) * Math.cos(up) * distance,
  );
  s.camera.lookAt(c);
  s.renderer.render(s.scene, s.camera);
  const ctx = target.getContext('2d')!;
  ctx.clearRect(0, 0, px, px);
  ctx.drawImage(s.renderer.domElement, 0, 0);
}
