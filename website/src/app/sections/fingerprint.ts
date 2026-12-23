import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { drawFigure } from '../art/figure';
import { still, whileVisible } from '../art/gl';
import { I18n } from '../i18n/i18n';

/** O desenho único de cada aparelho, para experimentar com um nome. O texto não sai da página. */
@Component({
  selector: 'app-fingerprint',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().fingerprint;
    <section class="section dark">
      <div>
        <h2>{{ t.title }}</h2>
        <p class="lead">{{ t.text }}</p>
        <input
          #field
          type="text"
          [attr.aria-label]="t.input"
          maxlength="40"
          autocomplete="off"
          [value]="text()"
          (input)="write(field.value)"
        />
      </div>
      <canvas #drawing role="img" [attr.aria-label]="t.image"></canvas>
    </section>
  `,
  styles: `
    section {
      display: grid;
      grid-template-columns: 1.2fr minmax(0, 560px);
      align-items: center;
      gap: 40px 80px;
    }
    canvas {
      width: 100%;
      aspect-ratio: 1;
    }
    .lead {
      margin: 26px 0 34px;
    }
    input {
      width: min(100%, 460px);
      padding: 12px 0;
      border: 0;
      border-bottom: 2px solid #fff;
      border-radius: 0;
      background: none;
      font-size: 26px;
      outline-offset: 8px;
    }
    @media (max-width: 820px) {
      section {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class Fingerprint {
  protected readonly i18n = inject(I18n);
  protected readonly text = signal('Nodar');
  private readonly drawing = viewChild.required<ElementRef<HTMLCanvasElement>>('drawing');

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() =>
      destroy.onDestroy(whileVisible(this.drawing().nativeElement, (now) => this.draw(now))),
    );
  }

  protected write(value: string): void {
    this.text.set(value);
    if (still) this.draw(0);
  }

  private draw(now: number): void {
    const canvas = this.drawing().nativeElement;
    const px = Math.round(Math.min(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2), 900));
    drawFigure(canvas, this.text().trim().toLowerCase() || 'nodar', {
      px,
      dark: true,
      time: still ? 0 : now / 1e3,
    });
  }
}
