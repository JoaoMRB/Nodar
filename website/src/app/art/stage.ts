import * as THREE from 'three';
import { DEVICE_IDS, type DeviceId } from '../demo/devices';
import { still, whileVisible } from './gl';
import { FLOOR, makeDevice, studio, type DeviceModel } from './models';

/** Posição no chão (x, z), rotação e escala. */
export type Layout = Record<DeviceId, [number, number, number, number]>;

export interface View {
  /** Altura da câmara, em radianos. */
  elevation: number;
  distance: number;
  targetX?: number;
  targetY?: number;
  /** Desvio da imagem, em fração da largura e da altura. */
  offsetX?: number;
  offsetY?: number;
}

export interface StageOptions {
  layout: Layout;
  view: (width: number, height: number) => View;
  background: (dark: boolean) => string;
  /** Chamada em cada fotograma com o ponto, em píxeis, onde fica o nome do aparelho. */
  label?: (id: DeviceId, x: number, y: number) => void;
  dark?: boolean;
  /** Até onde se espalha a cor de um desconhecido. */
  spread?: number;
}

interface Item extends DeviceModel {
  id: DeviceId;
  holder: THREE.Group;
  mirror: THREE.Group;
  size: number;
  phase: number;
  /** Valores pedidos e, a seguir, os que estão no ecrã (aproximam-se aos poucos). */
  show: number;
  tint: number;
  picked: number;
  shown: number;
  tinted: number;
  lifted: number;
}

/** O palco: o router ao centro a emitir ondas e os aparelhos à volta. */
export class Stage {
  /** Posição do ponteiro, de -0,5 a 0,5. */
  readonly pointer = { x: 0, y: 0 };

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  private readonly floor: THREE.ShaderMaterial;
  private readonly items: Item[];
  private readonly eased = { x: 0, y: 0 };
  private readonly stop: () => void;
  private readonly resize: ResizeObserver;
  private environment?: THREE.Texture;
  private view!: View;
  private width = 0;
  private height = 0;
  private time = 8;
  private last = 0;
  private wave = -1;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: StageOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'low-power',
    });
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

    this.floor = new THREE.ShaderMaterial({
      ...FLOOR,
      transparent: true,
      uniforms: {
        T: { value: 0 },
        D: { value: 0 },
        W: { value: -1 },
        A: { value: 1 },
        B: { value: new THREE.Color() },
        S: { value: DEVICE_IDS.map(() => new THREE.Vector4()) },
        F: { value: DEVICE_IDS.map(() => new THREE.Vector4(1, 0, 1, 1)) },
      },
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), this.floor);
    plane.rotation.x = -Math.PI / 2;
    plane.renderOrder = 2;
    this.scene.add(plane);

    // O shader espera o router na primeira posição: é dele que saem as ondas.
    const ids = [...DEVICE_IDS].sort((a, b) => Number(b === 'router') - Number(a === 'router'));
    this.items = ids.map((id, i) => this.add(id, i));

    this.setTheme(!!options.dark);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas);
    this.fit();
    this.stop = whileVisible(canvas, (now) => this.frame(now));
  }

  /** Muda o estado de um aparelho. A transição é feita pelo palco. */
  set(id: DeviceId, state: { show?: boolean; unknown?: boolean; selected?: boolean }): void {
    const item = this.items.find((i) => i.id === id)!;
    if (state.show !== undefined) item.show = +state.show;
    if (state.unknown !== undefined) item.tint = +state.unknown;
    if (state.selected !== undefined) item.picked = +state.selected;
    if (still) this.frame(0);
  }

  /** Uma onda grande a partir do router: é a análise da rede. */
  ping(): void {
    if (!still) this.wave = 0;
  }

  setTheme(dark: boolean): void {
    this.environment?.dispose();
    this.scene.environment = this.environment = studio(this.renderer, dark);
    const background = this.options.background(dark);
    this.renderer.setClearColor(new THREE.Color(background));
    this.renderer.toneMappingExposure = dark ? 1.35 : 1.02;
    const u = this.floor.uniforms;
    // O shader do chão trabalha já em sRGB, por isso a cor vai sem conversão.
    const [r, g, b] = background.match(/\w\w/g)!.map((hex) => parseInt(hex, 16) / 255);
    (u['B'].value as THREE.Color).setRGB(r, g, b);
    u['D'].value = dark ? 1 : 0;
    u['A'].value = dark ? 0.72 : 0.8;
    if (still && this.width) this.frame(0);
  }

  dispose(): void {
    this.stop();
    this.resize.disconnect();
    this.environment?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private add(id: DeviceId, index: number): Item {
    const model = makeDevice(id);
    const mirror = model.group.clone();
    // As teclas do portátil não se notam no reflexo.
    mirror.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.visible = false;
    });
    const holder = new THREE.Group();
    holder.add(model.group, mirror);
    this.scene.add(holder);
    const [x, z, turn, size] = this.options.layout[id];
    holder.position.set(x, 0, z);
    holder.rotation.y = turn;
    return {
      ...model,
      id,
      holder,
      mirror,
      size,
      phase: index * 1.7,
      show: 1,
      tint: 0,
      picked: 0,
      shown: 0,
      tinted: 0,
      lifted: 0,
    };
  }

  private fit(): void {
    const box = this.canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    this.width = box.width;
    this.height = box.height;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    this.renderer.setSize(box.width, box.height, false);
    const v = (this.view = this.options.view(box.width, box.height));
    this.camera.aspect = box.width / box.height;
    this.camera.setViewOffset(
      box.width,
      box.height,
      -(v.offsetX ?? 0) * box.width,
      -(v.offsetY ?? 0) * box.height,
      box.width,
      box.height,
    );
    this.camera.updateProjectionMatrix();
    this.frame(this.last);
  }

  private frame(now: number): void {
    if (!this.width) return;
    const elapsed = this.last ? Math.min(0.4, Math.max(0, now - this.last) / 1e3) : 0.016;
    const dt = Math.min(0.05, elapsed);
    this.last = now;
    if (!still) this.time += dt;
    const ease = (k: number) => (still ? 1 : 1 - Math.pow(1 - k, elapsed * 60));

    if (this.wave >= 0) {
      this.wave += dt * 6.5;
      if (this.wave > 16) this.wave = -1;
    }
    this.moveCamera(ease(0.05));

    const u = this.floor.uniforms;
    u['T'].value = this.time;
    u['W'].value = this.wave;
    this.items.forEach((item, i) => {
      item.shown += (item.show - item.shown) * ease(0.09);
      item.tinted += (item.tint - item.tinted) * ease(0.05);
      item.lifted += (item.picked - item.lifted) * ease(0.1);
      this.place(item);

      const { x, z } = item.holder.position;
      const turn = item.holder.rotation.y;
      const scale = item.group.scale.x;
      (u['S'].value as THREE.Vector4[])[i].set(
        x,
        z,
        item.shown * (1 + item.lifted * 0.8),
        item.tinted * item.shown * (this.options.spread ?? 1),
      );
      (u['F'].value as THREE.Vector4[])[i].set(
        Math.cos(turn),
        -Math.sin(turn),
        item.foot[0] * scale * 0.86,
        item.foot[1] * scale * 0.8,
      );
    });

    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  private moveCamera(k: number): void {
    this.eased.x += (this.pointer.x - this.eased.x) * k;
    this.eased.y += (this.pointer.y - this.eased.y) * k;
    const { elevation, distance, targetX = 0, targetY = 0 } = this.view;
    const around = this.eased.x * 0.1;
    this.camera.position.set(
      Math.sin(around) * Math.cos(elevation) * distance + targetX,
      Math.sin(elevation + this.eased.y * 0.04) * distance,
      Math.cos(around) * Math.cos(elevation) * distance,
    );
    this.camera.lookAt(targetX, targetY, 0);
  }

  private place(item: Item): void {
    const { group, mirror } = item;
    const scale = item.size * item.scale * Math.max(0.001, item.shown) * (1 + item.lifted * 0.1);
    const phone = item.id === 'phone';
    const float = item.id === 'router' ? 0 : 0.035 * Math.sin(this.time * 1.1 + item.phase);
    const y = 0.05 + float + item.lifted * 0.28 + (phone ? 0.12 : 0);
    group.scale.setScalar(scale);
    group.position.y = y;
    mirror.scale.set(scale, -scale, scale);
    mirror.position.y = -y;
    item.holder.visible = item.shown > 0.01;
    item.color.value = item.tinted;
    if (phone) {
      const turn = Math.sin(this.time * 0.45) * 0.22;
      group.rotation.set(-0.16, turn, -0.1);
      mirror.rotation.set(0.16, turn, 0.1);
    }
  }

  private placeLabels(): void {
    const { label } = this.options;
    if (!label) return;
    const point = new THREE.Vector3();
    for (const item of this.items) {
      const { x, z } = item.holder.position;
      const scale = item.size * item.scale;
      const front = item.foot[1] + Math.abs(Math.sin(item.holder.rotation.y)) * item.foot[0] * 0.8;
      point.set(x, 0, z + front * scale + 0.1).project(this.camera);
      label(item.id, ((point.x + 1) / 2) * this.width, ((1 - point.y) / 2) * this.height);
    }
  }
}
