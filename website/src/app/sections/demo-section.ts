import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LiveDemo } from '../demo/live-demo';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-demo-section',
  imports: [LiveDemo],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().demo;
    <section class="section" id="app">
      <div class="heading">
        <h2>{{ t.title }}</h2>
        <p class="lead">{{ t.text }}</p>
      </div>
      <div class="frame" role="group" [attr.aria-label]="t.label">
        @defer (on viewport; prefetch on idle) {
          <app-live-demo />
        } @placeholder {
          <div class="waiting"></div>
        }
      </div>
    </section>
  `,
  styles: `
    .frame {
      overflow: hidden;
      height: 790px;
      margin-top: clamp(44px, 5vw, 80px);
      border-radius: 14px;
      background: #000;
      box-shadow: 0 50px 90px -40px #0009;
    }
    .waiting {
      height: 100%;
    }
    @media (max-width: 820px) {
      .frame {
        height: 720px;
      }
    }
  `,
})
export class DemoSection {
  protected readonly i18n = inject(I18n);
}
