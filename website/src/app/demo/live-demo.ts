import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { drawFigure } from '../art/figure';
import { loadArt } from '../art/load';
import { Portrait } from '../art/portrait.directive';
import type { Layout, Stage } from '../art/stage';
import { I18n } from '../i18n/i18n';
import { Logo } from '../shared/logo';
import { DEVICES, type Device, type DeviceId, type Trust } from './devices';

const VIEWS = ['devices', 'security', 'history', 'watched', 'options'] as const;
type View = (typeof VIEWS)[number];
type Filter = 'all' | 'unknown' | 'vulnerable';

const LAYOUT: Layout = {
  router: [0, 0, 0.1, 1.1],
  tv: [-1.6, -4, 0.12, 1.02],
  laptop: [-3.9, -1.3, 0.5, 1],
  nas: [3.7, -2.9, -0.35, 0.98],
  printer: [-3.4, 2, 0.5, 0.95],
  ps5: [1.5, -4.4, -0.45, 0.95],
  homelab: [-0.5, 3.3, 0.25, 0.95],
  phone: [3.2, 2.4, -0.3, 1.12],
};

/** A app a correr no browser, com a rede fictícia de devices.ts. Nada é analisado de verdade. */
@Component({
  selector: 'app-live-demo',
  imports: [Logo, NgTemplateOutlet, Portrait],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './live-demo.html',
  styleUrl: './live-demo.scss',
  host: { '[class.light]': '!dark()' },
})
export class LiveDemo {
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().app);
  protected readonly views = VIEWS;
  protected readonly devices = DEVICES;

  protected readonly view = signal<View>('devices');
  protected readonly dark = signal(true);
  protected readonly selectedId = signal<DeviceId>('phone');
  /** No telemóvel, os detalhes abrem por cima da lista. */
  protected readonly detailOpen = signal(false);
  protected readonly filter = signal<Filter>('all');
  protected readonly query = signal('');
  protected readonly scanning = signal(false);
  /** Quantos aparelhos a análise já encontrou. */
  protected readonly found = signal(DEVICES.length);
  protected readonly watched = signal<ReadonlySet<DeviceId>>(new Set(['laptop']));
  protected readonly trust = signal<Record<DeviceId, Trust>>(
    Object.fromEntries(DEVICES.map((d) => [d.id, d.trust])) as Record<DeviceId, Trust>,
  );
  protected readonly customNames = signal<Partial<Record<DeviceId, string>>>({});
  protected readonly naming = signal<DeviceId | null>(null);
  protected readonly internetAsked = signal(false);
  protected readonly options = signal([true, true, false, true, true, false]);
  protected readonly toast = signal('');
  protected readonly toastVisible = signal(false);

  protected readonly selected = computed(() => this.device(this.selectedId()));
  protected readonly pending = computed(() => DEVICES.some((d) => this.trust()[d.id] === 'new'));
  protected readonly watchedDevices = computed(() =>
    DEVICES.filter((d) => this.watched().has(d.id)),
  );

  protected readonly filters = computed(() => {
    const t = this.t().filters;
    return [
      { key: 'all' as const, label: t.all, count: DEVICES.length },
      {
        key: 'unknown' as const,
        label: t.unknown,
        count: DEVICES.filter((d) => this.isUnknown(d.id)).length,
      },
      {
        key: 'vulnerable' as const,
        label: t.vulnerable,
        count: DEVICES.filter((d) => d.vulnerabilities).length,
      },
    ];
  });

  protected readonly groups = computed(() => {
    const query = this.query().trim().toLowerCase();
    const matches = DEVICES.slice(0, this.found()).filter((d) => {
      if (this.filter() === 'unknown' && !this.isUnknown(d.id)) return false;
      if (this.filter() === 'vulnerable' && !d.vulnerabilities) return false;
      return [this.name(d.id), d.ip, d.mac, d.model, this.text(d.id).note]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
    return (['new', 'unknown', 'mine'] as const)
      .map((trust) => ({ trust, devices: matches.filter((d) => this.trust()[d.id] === trust) }))
      .filter((g) => g.devices.length);
  });

  protected readonly issues = ['nas', 'homelab', 'router'] as const;
  protected readonly byDevice = (['homelab', 'nas', 'router'] as const).map((id) => {
    const d = this.device(id);
    return {
      ...d,
      width: (d.vulnerabilities / 61) * 100,
      exploitedShare: (d.exploited / d.vulnerabilities) * 100,
    };
  });
  protected readonly events = [
    { time: '21:42', id: 'ps5', kind: 'joined' },
    { time: '19:08', id: 'phone', kind: 'first' },
    { time: '18:55', id: 'tv', kind: 'joined' },
    { time: '13:20', id: 'tv', kind: 'left' },
    { time: '09:02', id: 'laptop', kind: 'joined' },
  ] as const;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('field');
  private readonly fingerprint = viewChild<ElementRef<HTMLCanvasElement>>('fingerprint');
  private readonly stage = signal<Stage | null>(null);
  private scanTimer?: ReturnType<typeof setInterval>;
  private toastTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    let alive = true;
    inject(DestroyRef).onDestroy(() => {
      alive = false;
      clearInterval(this.scanTimer);
      clearTimeout(this.toastTimer);
      this.stage()?.dispose();
    });

    afterNextRender(() => {
      loadArt()
        .then(({ Stage }) => {
          if (!alive) return;
          this.stage.set(
            new Stage(this.canvas().nativeElement, {
              layout: LAYOUT,
              dark: this.dark(),
              spread: 0.5,
              background: (dark) => (dark ? '#08090a' : '#d3d6d9'),
              view: (w, h) => ({
                elevation: 0.74,
                distance: Math.max(23.5, 23.97 / (w / h)),
                targetY: 0.3,
                offsetY: -0.055,
              }),
              label: (id, x, y) => this.placeLabel(id, x, y),
            }),
          );
        })
        .catch(() => undefined); // sem WebGL ficam a lista e os detalhes
    });

    effect(() => this.stage()?.setTheme(this.dark()));
    effect(() => {
      const stage = this.stage();
      if (!stage) return;
      DEVICES.forEach((d, i) => {
        const show = i < this.found();
        stage.set(d.id, {
          show,
          unknown: show && this.isUnknown(d.id),
          selected: this.selectedId() === d.id,
        });
      });
    });
    effect(() => {
      const canvas = this.fingerprint()?.nativeElement;
      const { id, mac } = this.selected();
      if (canvas)
        drawFigure(canvas, mac, {
          px: 128,
          flat: true,
          dark: this.dark(),
          col: +this.isUnknown(id),
        });
    });
  }

  protected device(id: DeviceId): Device {
    return DEVICES.find((d) => d.id === id)!;
  }

  protected text(id: DeviceId) {
    return this.i18n.t().devices[id];
  }

  protected name(id: DeviceId): string {
    return this.customNames()[id] ?? this.text(id).name;
  }

  protected label(id: DeviceId): string {
    return this.customNames()[id] ?? (id === 'laptop' ? this.text(id).name : this.text(id).short);
  }

  protected isUnknown(id: DeviceId): boolean {
    return this.trust()[id] !== 'mine';
  }

  protected fill(text: string, ...args: (string | number)[]): string {
    return this.i18n.format(text, ...args);
  }

  protected score(value: number): string {
    return value.toLocaleString(this.i18n.lang() === 'pt' ? 'pt-PT' : 'en', {
      minimumFractionDigits: 1,
    });
  }

  protected go(view: View): void {
    this.view.set(view);
    this.detailOpen.set(false);
    this.host.querySelector('.view')?.scrollTo(0, 0);
  }

  protected select(id: DeviceId): void {
    this.selectedId.set(id);
    this.view.set('devices');
    this.detailOpen.set(true);
    this.host.querySelector('.detail')?.scrollTo(0, 0);
  }

  protected answer(trust: 'mine' | 'unknown'): void {
    const id = this.selectedId();
    const askName = trust === 'mine' && id === 'phone';
    this.trust.update((all) => ({ ...all, [id]: trust }));
    this.naming.set(askName ? id : null);
    if (!askName)
      this.say(this.fill(trust === 'mine' ? this.t().nowMine : this.t().nowUnknown, this.name(id)));
  }

  protected saveName(value: string): void {
    const name = value.trim();
    if (name) this.customNames.update((all) => ({ ...all, [this.selectedId()]: name }));
    this.naming.set(null);
    this.say(this.t().nameSaved);
  }

  protected toggleWatch(id: DeviceId): void {
    const next = new Set(this.watched());
    const on = !next.delete(id);
    if (on) next.add(id);
    this.watched.set(next);
    this.say(this.fill(on ? this.t().nowWatched : this.t().notWatched, this.name(id)));
  }

  protected toggleOption(index: number): void {
    this.options.update((all) => all.map((on, i) => (i === index ? !on : on)));
  }

  protected scan(): void {
    if (this.scanning()) return;
    this.go('devices');
    this.filter.set('all');
    this.query.set('');
    this.found.set(0);
    this.scanning.set(true);
    this.stage()?.ping();
    this.scanTimer = setInterval(() => {
      this.found.update((n) => n + 1);
      if (this.found() < DEVICES.length) return;
      clearInterval(this.scanTimer);
      this.scanning.set(false);
      this.say(this.t().scanned);
    }, 300);
  }

  protected onPointer(event: PointerEvent): void {
    const stage = this.stage();
    if (!stage) return;
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    stage.pointer.x = (event.clientX - box.left) / box.width - 0.5;
    stage.pointer.y = (event.clientY - box.top) / box.height - 0.5;
  }

  /** Corre em cada fotograma, por isso mexe diretamente no elemento. */
  private readonly labels = new Map<DeviceId, HTMLElement>();
  private placeLabel(id: DeviceId, x: number, y: number): void {
    let el = this.labels.get(id);
    if (!el) {
      el = this.host.querySelector<HTMLElement>(`.spot[data-id="${id}"]`) ?? undefined;
      if (!el) return;
      this.labels.set(id, el);
    }
    el.style.transform = `translate(${x}px, ${y}px)`;
  }

  private say(text: string): void {
    this.toast.set(text);
    this.toastVisible.set(true);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastVisible.set(false), 2600);
  }
}
