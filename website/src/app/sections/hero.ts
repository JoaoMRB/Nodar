import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { loadArt } from '../art/load';
import type { Layout, Stage, View } from '../art/stage';
import { DEVICE_IDS, type DeviceId } from '../demo/devices';
import { I18n } from '../i18n/i18n';
import { LATEST_EXE, REPO } from '../shared/links';
import { Logo } from '../shared/logo';

const LAYOUT: Layout = {
  router: [0, 0, 0.1, 1.5],
  tv: [-2.1, -4.5, 0.14, 1.42],
  laptop: [-4.5, -1.1, 0.5, 1.35],
  nas: [4.5, -4.3, -0.35, 1.25],
  printer: [-3.7, 3, 0.5, 1.25],
  ps5: [1.7, -5.2, -0.45, 1.25],
  homelab: [-0.2, 4.2, 0.3, 1.25],
  phone: [4.2, 1.9, -0.32, 1.65],
};

/** A abertura: os aparelhos da casa à volta do router. O telemóvel é o único que ainda não conheces. */
@Component({
  selector: 'app-hero',
  imports: [Logo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
  host: { id: 'top', '(pointermove)': 'onPointer($event)' },
})
export class Hero {
  protected readonly i18n = inject(I18n);
  protected readonly download = LATEST_EXE;
  protected readonly repo = REPO;
  protected readonly labelled = DEVICE_IDS.filter((id) => id !== 'phone');
  protected readonly answer = signal<'mine' | 'unknown' | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('scene');
  private readonly stage = signal<Stage | null>(null);
  private readonly narrow = matchMedia('(max-width: 820px)');
  private readonly labels = new Map<DeviceId, HTMLElement>();

  constructor() {
    let alive = true;
    inject(DestroyRef).onDestroy(() => {
      alive = false;
      this.stage()?.dispose();
    });

    afterNextRender(() => {
      loadArt()
        .then(({ Stage }) => {
          if (!alive) return;
          const stage = new Stage(this.canvas().nativeElement, {
            layout: LAYOUT,
            background: () => '#cfd2d5',
            view: (w, h) => this.frame(w, h),
            label: (id, x, y) => this.place(id, x, y),
          });
          stage.ping();
          this.stage.set(stage);
          this.host.classList.add('ready');
        })
        .catch(() => undefined); // sem WebGL ficam o texto e o fundo prateado
    });

    effect(() => this.stage()?.set('phone', { unknown: this.answer() !== 'mine' }));
  }

  protected reply(answer: 'mine' | 'unknown' | null): void {
    this.answer.set(answer);
    this.stage()?.ping();
  }

  protected onPointer(event: PointerEvent): void {
    const stage = this.stage();
    if (!stage || event.pointerType !== 'mouse') return;
    stage.pointer.x = event.clientX / innerWidth - 0.5;
    stage.pointer.y = event.clientY / innerHeight - 0.5;
  }

  /** No computador a cena fica à direita do texto; no telemóvel, por cima. */
  private frame(width: number, height: number): View {
    if (this.narrow.matches) {
      const offsetY = -0.27 * Math.min(1, (1.9 * width) / height);
      return {
        elevation: 0.62,
        distance: (height / width) * 30,
        targetX: 0.1,
        targetY: 0.4,
        offsetY,
      };
    }
    const distance = Math.max(31, 49.6 / (width / height));
    return { elevation: 0.56, distance, targetX: 0.5, targetY: 0.5, offsetX: 0.215, offsetY: 0.02 };
  }

  /** Corre em cada fotograma, por isso mexe diretamente no elemento. */
  private place(id: DeviceId, x: number, y: number): void {
    let el = this.labels.get(id);
    if (!el) {
      el = this.host.querySelector<HTMLElement>(`[data-id="${id}"]`) ?? undefined;
      if (!el) return;
      this.labels.set(id, el);
    }
    if (id !== 'phone') el.style.transform = `translate(${x}px, ${y}px)`;
    else if (this.narrow.matches) el.style.transform = '';
    else
      el.style.transform = `translate(${Math.min(x - 135, this.host.clientWidth - 294)}px, ${y + 26}px)`;
  }
}
