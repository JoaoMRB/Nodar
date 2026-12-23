import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { Field } from '../art/field';
import { I18n } from '../i18n/i18n';
import { ISSUES, LATEST_EXE, README, REPO } from '../shared/links';

/** O fecho da página: descarregar e as ligações de rodapé, sobre metal líquido. */
@Component({
  selector: 'app-ending',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t();
    <canvas #surface aria-hidden="true"></canvas>
    <div class="section">
      <h2>{{ t.end.title }}</h2>
      <p>{{ t.end.text }}</p>
      <a class="button" [href]="download">{{ t.download }}</a>
      <footer>
        <span>{{ t.end.license }}</span>
        <a [href]="readme(i18n.lang())">{{ t.end.docs }}</a>
        <a [href]="repo">{{ t.end.code }}</a>
        <a [href]="issues">{{ t.end.issues }}</a>
      </footer>
    </div>
  `,
  styles: `
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      overflow: hidden;
      min-height: 92svh;
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
    .section {
      position: relative;
      padding-bottom: 0;
    }
    h2 {
      font-size: clamp(48px, 9.4vw, 168px);
    }
    p {
      margin: 26px 0;
      font-size: 19px;
    }
    footer {
      display: flex;
      flex-wrap: wrap;
      gap: 10px 28px;
      padding: 60px 0;
      font-size: 15px;
    }
    footer span {
      margin-right: auto;
    }
    @media (max-width: 820px) {
      :host {
        min-height: 80svh;
      }
      footer {
        padding-bottom: 40px;
      }
      footer span {
        width: 100%;
      }
    }
  `,
  host: { '(pointermove)': 'onPointer($event)' },
})
export class Ending {
  protected readonly i18n = inject(I18n);
  protected readonly download = LATEST_EXE;
  protected readonly repo = REPO;
  protected readonly issues = ISSUES;
  protected readonly readme = README;

  private readonly surface = viewChild.required<ElementRef<HTMLCanvasElement>>('surface');
  private field?: Field;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.field?.dispose());
    afterNextRender(() => {
      const sources = [
        { x: 0.8, y: 0.3, amp: 1.6, col: 1.4 },
        { x: 0.55, y: 0.16, amp: 0.8 },
        { x: 0.94, y: 0.66, amp: 0.8 },
      ];
      this.field = new Field(this.surface().nativeElement, sources, [0.2, 0.86, 0.5, 0.5]);
    });
  }

  protected onPointer(event: PointerEvent): void {
    const box = this.surface().nativeElement.getBoundingClientRect();
    this.field?.move(
      (event.clientX - box.left) / box.width,
      (event.clientY - box.top) / box.height,
    );
  }
}
