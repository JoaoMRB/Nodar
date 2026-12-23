import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-privacy',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().privacy;
    <section class="section white" id="privacidade">
      <div class="heading">
        <h2>{{ t.title }}</h2>
        <p class="lead">{{ t.text }}</p>
      </div>
      <div class="services">
        @for (s of t.services; track s.name) {
          <div>
            <h3>{{ s.name }}</h3>
            <p>{{ s.text }}</p>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .services {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 34px;
      margin-top: 70px;
    }
    h3 {
      margin-bottom: 8px;
      font-size: 20px;
      font-weight: 600;
    }
    .services p {
      color: var(--soft);
    }
    @media (max-width: 820px) {
      .services {
        grid-template-columns: 1fr 1fr;
        margin-top: 44px;
      }
    }
    @media (max-width: 460px) {
      .services {
        grid-template-columns: 1fr;
        gap: 24px;
      }
    }
  `,
})
export class Privacy {
  protected readonly i18n = inject(I18n);
}
