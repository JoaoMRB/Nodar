import { DestroyRef, Directive, ElementRef, effect, inject, input, signal } from '@angular/core';
import type { DeviceId } from '../demo/devices';
import { still, whileVisible } from './gl';
import { loadArt } from './load';

/** `<canvas appPortrait="nas">`: retrato em 3D de um aparelho, parado ou a rodar devagar. */
@Directive({ selector: 'canvas[appPortrait]' })
export class Portrait {
  readonly appPortrait = input.required<DeviceId>();
  readonly dark = input(false);
  readonly unknown = input(false);
  readonly risk = input(false);
  readonly spin = input(false);
  /** Lado em píxeis quando está parado. A rodar, segue o tamanho no ecrã. */
  readonly px = input(112);

  private readonly canvas = inject<ElementRef<HTMLCanvasElement>>(ElementRef).nativeElement;
  private readonly art = signal<Awaited<ReturnType<typeof loadArt>> | null>(null);

  constructor() {
    let alive = true;
    inject(DestroyRef).onDestroy(() => (alive = false));
    loadArt()
      .then((art) => alive && this.art.set(art))
      .catch(() => undefined); // sem WebGL a página fica só com o texto

    effect((onCleanup) => {
      const art = this.art();
      if (!art) return;
      const id = this.appPortrait();
      const dark = this.dark();
      const risk = this.risk();
      const target = +this.unknown();
      if (!this.spin()) {
        this.draw(() =>
          art.drawPortrait(this.canvas, id, { px: this.px(), dark, risk, col: target }),
        );
        return;
      }
      let col = this.shown?.id === id ? this.shown.col : target;
      onCleanup(
        whileVisible(this.canvas, (now) => {
          col += (target - col) * (still ? 1 : 0.05);
          this.shown = { id, col };
          const px = Math.round(
            Math.min(this.canvas.clientWidth * Math.min(devicePixelRatio || 1, 2), 1100),
          );
          const rotation = still ? 0 : Math.sin(now / 2600) * 0.38;
          this.draw(() => art.drawPortrait(this.canvas, id, { px, dark, risk, col, rotation }));
        }),
      );
    });
  }

  private shown?: { id: DeviceId; col: number };

  private draw(paint: () => void): void {
    try {
      paint();
    } catch {
      /* sem WebGL */
    }
  }
}
