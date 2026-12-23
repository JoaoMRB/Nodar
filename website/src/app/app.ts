import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Alerts } from './sections/alerts';
import { DemoSection } from './sections/demo-section';
import { Ending } from './sections/ending';
import { Fingerprint } from './sections/fingerprint';
import { Hero } from './sections/hero';
import { Names } from './sections/names';
import { Privacy } from './sections/privacy';
import { Questions } from './sections/questions';
import { Risk } from './sections/risk';

@Component({
  selector: 'app-root',
  imports: [Hero, DemoSection, Names, Risk, Alerts, Privacy, Fingerprint, Questions, Ending],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <app-hero />
      <app-demo-section />
      <app-names />
      <app-risk />
      <app-alerts />
      <app-privacy />
      <app-fingerprint />
      <app-questions />
      <app-ending />
    </main>
  `,
})
export class App {}
