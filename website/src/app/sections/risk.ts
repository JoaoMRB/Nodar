import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Portrait } from '../art/portrait.directive';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-risk',
  imports: [Portrait],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().risk;
    <section class="section dark">
      <canvas
        appPortrait="nas"
        [spin]="true"
        [dark]="true"
        [risk]="true"
        role="img"
        [attr.aria-label]="t.image"
      ></canvas>
      <div>
        <h2>{{ t.title }}</h2>
        <p class="lead">{{ t.example }}</p>
        <p class="lead">{{ t.how }}</p>
      </div>
    </section>
  `,
  styles: `
    section {
      display: grid;
      grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
      align-items: center;
      gap: 40px 70px;
      overflow: hidden;
    }
    canvas {
      width: 112%;
      aspect-ratio: 1;
    }
    p {
      margin-top: 24px;
    }
    @media (max-width: 820px) {
      section {
        grid-template-columns: minmax(0, 1fr);
      }
      canvas {
        width: 100%;
      }
    }
  `,
})
export class Risk {
  protected readonly i18n = inject(I18n);
}
