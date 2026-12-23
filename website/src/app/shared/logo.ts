import { ChangeDetectionStrategy, Component } from '@angular/core';

/** O ícone em traço simples: o router, a rede à volta e a gota de cor que acabou de entrar. */
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle
        cx="14.5"
        cy="17.5"
        r="11"
        fill="none"
        stroke="currentColor"
        stroke-width="4"
        [attr.mask]="'url(#' + id + 'm)'"
      />
      <circle cx="14.5" cy="17.5" r="3.7" fill="currentColor" />
      <circle cx="23.4" cy="8.6" r="6" [attr.fill]="'url(#' + id + 'g)'" />
      <defs>
        <mask [id]="id + 'm'">
          <path fill="#fff" d="M0 0h32v32H0z" />
          <circle cx="23.4" cy="8.6" r="7.9" />
        </mask>
        <linearGradient [id]="id + 'g'" x1="0" y1="0" x2="1" y2="1">
          <stop stop-color="#4cc3f5" />
          <stop offset=".5" stop-color="#9f6bff" />
          <stop offset="1" stop-color="#ffa83d" />
        </linearGradient>
      </defs>
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      width: 1em;
      height: 1em;
      flex: none;
    }
    svg {
      width: 100%;
      height: 100%;
    }
  `,
})
export class Logo {
  private static count = 0;
  /** Os identificadores do SVG são globais na página, por isso cada logótipo tem os seus. */
  protected readonly id = `logo${Logo.count++}`;
}
