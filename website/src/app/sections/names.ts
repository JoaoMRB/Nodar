import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Portrait } from '../art/portrait.directive';
import { DEVICES } from '../demo/devices';
import { I18n } from '../i18n/i18n';

/** Como um endereço passa a ter nome. */
@Component({
  selector: 'app-names',
  imports: [Portrait],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().names;
    <section class="section white">
      <div class="heading">
        <h2>{{ t.title }}</h2>
        <p class="lead">{{ t.text }}</p>
      </div>
      <div class="list">
        @for (d of devices; track d.id) {
          <div class="item">
            <span>{{ d.ip }}</span>
            <canvas [appPortrait]="d.id" [spin]="true" aria-hidden="true"></canvas>
            <div>
              <h3>{{ t[d.id].name }}</h3>
              <p>{{ t[d.id].how }}</p>
            </div>
          </div>
        }
      </div>
    </section>
  `,
  styles: `
    .list {
      margin-top: 60px;
    }
    .item {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 240px minmax(0, 1.3fr);
      align-items: center;
      gap: 20px 50px;
      border-bottom: 1.5px solid #000;
    }
    canvas {
      width: 100%;
      margin: -14px 0;
      aspect-ratio: 1;
    }
    span {
      color: #6b6f75;
      font-size: clamp(18px, 2vw, 30px);
      font-stretch: 112%;
      letter-spacing: -0.03em;
    }
    h3 {
      margin-bottom: 8px;
      font-size: clamp(22px, 2.4vw, 38px);
      font-stretch: 118%;
      font-weight: 550;
      letter-spacing: -0.04em;
      line-height: 1.05;
    }
    p:not(.lead) {
      color: var(--soft);
    }
    @media (max-width: 820px) {
      .list {
        margin-top: 40px;
      }
      .item {
        grid-template-columns: 110px minmax(0, 1fr);
        gap: 2px 18px;
        padding: 12px 0;
      }
      span {
        grid-column: 2;
      }
      canvas {
        grid-row: 1 / 3;
        grid-column: 1;
        margin: 0;
      }
    }
  `,
})
export class Names {
  protected readonly i18n = inject(I18n);
  protected readonly devices = (['router', 'homelab', 'laptop'] as const).map((id) => ({
    id,
    ip: DEVICES.find((d) => d.id === id)!.ip,
  }));
}
