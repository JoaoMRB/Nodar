import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18n } from '../i18n/i18n';

@Component({
  selector: 'app-questions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().questions;
    <section class="section white" id="perguntas">
      <h2>{{ t.title }}</h2>
      <div>
        @for (item of t.items; track $index) {
          <details [open]="$first">
            <summary>{{ item.q }}</summary>
            <p>{{ item.a }}</p>
          </details>
        }
      </div>
    </section>
  `,
  styles: `
    section {
      display: grid;
      grid-template-columns: 1fr 1.3fr;
      gap: 40px 70px;
    }
    details {
      border-bottom: 1.5px solid #000;
    }
    summary {
      display: flex;
      justify-content: space-between;
      gap: 20px;
      padding: 20px 0;
      cursor: pointer;
      font-size: clamp(20px, 1.9vw, 28px);
      font-stretch: 112%;
      font-weight: 500;
      letter-spacing: -0.025em;
      list-style: none;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    summary::after {
      content: '+';
      font-size: 1.3em;
      font-weight: 300;
      line-height: 1;
    }
    details[open] summary::after {
      content: '\\2212';
    }
    p {
      max-width: 62ch;
      padding-bottom: 24px;
      color: var(--soft);
    }
    @media (max-width: 820px) {
      section {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
})
export class Questions {
  protected readonly i18n = inject(I18n);
}
