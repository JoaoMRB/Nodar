import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Portrait } from '../art/portrait.directive';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-alerts',
  imports: [Portrait],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().alerts;
    <section class="section">
      <div>
        <h2>{{ t.title }}</h2>
        <p class="lead">{{ t.text }}</p>
      </div>
      <div class="toast">
        <canvas appPortrait="phone" [spin]="true" [unknown]="true" aria-hidden="true"></canvas>
        <div>
          <b>{{ t.toastTitle }}</b>
          <p>{{ t.toastDevice }}</p>
          <small>{{ t.toastAction }}</small>
        </div>
      </div>
    </section>
  `,
  styles: `
    section {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      align-items: center;
      gap: 40px 80px;
    }
    .lead {
      margin-top: 26px;
    }
    .toast {
      display: grid;
      grid-template-columns: 130px 1fr;
      align-items: center;
      gap: 10px;
      padding: 14px 26px 14px 10px;
      border-radius: 22px;
      background: #fff;
      box-shadow: 0 40px 70px -30px #0008;
      font-size: 19px;
      line-height: 1.35;
    }
    canvas {
      width: 130px;
      height: 130px;
    }
    small {
      color: var(--soft);
      font-size: 16px;
    }
    @media (max-width: 820px) {
      section {
        grid-template-columns: minmax(0, 1fr);
      }
      .toast {
        grid-template-columns: 90px 1fr;
        font-size: 17px;
      }
      canvas {
        width: 90px;
        height: 90px;
      }
    }
  `,
})
export class Alerts {
  protected readonly i18n = inject(I18n);
}
