/** `custom:liberelie-pair-card` (washer and dryer) and `custom:liberelie-card` (one machine). Each machine is its picture, one big line that says how it is doing, and only the
 *  controls that work right now; everything else waits in the details sheet. It draws again only when one of its own entities changed. */
import { LitElement, css, html, nothing } from "lit";
import type { TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { renderIcon } from "lucent-ha";
import { machineArt, machineStyles } from "./art/machine.ts";
import type { CardSettings, RawConfig } from "./core/config.ts";
import { PAIR_TYPE, SINGLE_TYPE, pairSettings, singleSettings } from "./core/config.ts";
import type { Machine } from "./core/entities.ts";
import { findMachine } from "./core/entities.ts";
import type { Hass, HassState } from "./core/hass.ts";
import type { Alert, MachineView, Picker } from "./core/model.ts";
import { summaryOf, viewOf } from "./core/model.ts";

const TICK_MS = 30_000;
let serial = 0;

abstract class LaundryCard extends LitElement {
  static properties = { _tick: { state: true }, _sheet: { state: true }, _busy: { state: true } };

  static styles = [
    machineStyles,
    css`
      :host { display: block; container: lb / inline-size; }
      ha-card { display: block; overflow: hidden; }
      *, *::before, *::after { box-sizing: border-box; }
      .card {
        --lb-accent: var(--lu-info, var(--primary-color));
        --pad: var(--lu-space-4, 16px);
        display: flex; flex-direction: column; gap: var(--lu-space-4, 16px); min-width: 0; max-width: 1100px; margin: 0 auto; padding: var(--pad);
        color: var(--lu-ink, var(--primary-text-color)); font-family: var(--ha-font-family-body, Roboto, system-ui, sans-serif);
      }
      ha-icon, .icon { display: inline-flex; line-height: 0; }
      .top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; min-width: 0; }
      h2 { margin: 0; font-size: 1.125rem; line-height: 1.3; font-weight: 600; overflow-wrap: anywhere; }
      .summary { flex: 1 1 8rem; min-width: 0; }
      .quiet { margin: 0; font-size: .875rem; line-height: 1.4; color: var(--lu-ink-2, var(--secondary-text-color)); overflow-wrap: anywhere; }

      .machines { display: grid; min-width: 0; }
      .unit { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px 16px; min-width: 0; }
      .unit + .unit { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--lu-edge, var(--divider-color)); }
      .picture { display: block; width: 100%; padding: 0; border: 0; background: none; color: inherit; cursor: pointer; border-radius: 8px; line-height: 0; align-self: start; -webkit-tap-highlight-color: transparent; }
      .picture img { width: 100%; aspect-ratio: 190 / 262; display: block; }
      .picture:focus-visible { outline: none; box-shadow: var(--lu-focus-ring, 0 0 0 3px var(--primary-color)); }
      .unit[data-phase="offline"] .picture, .unit[data-phase="missing"] .picture { opacity: .45; }

      .text { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
      .name { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-height: 28px; min-width: 0; }
      h3 { margin: 0; font-size: .9375rem; line-height: 1.3; font-weight: 600; color: var(--lu-ink-2, var(--secondary-text-color)); overflow-wrap: anywhere; }
      .main { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 12px; min-width: 0; }
      .headline { display: inline-flex; align-items: center; gap: 8px; min-width: 0; font-size: 1.875rem; line-height: 1.15; font-weight: 600; letter-spacing: -.01em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
      .aside { font-size: .9375rem; line-height: 1.4; font-weight: 600; font-variant-numeric: tabular-nums; }
      .detail { font-size: .9375rem; line-height: 1.4; color: var(--lu-ink-2, var(--secondary-text-color)); overflow-wrap: anywhere; }
      .unit[data-phase="off"] .headline, .unit[data-phase="offline"] .headline, .unit[data-phase="missing"] .headline { color: var(--lu-ink-2, var(--secondary-text-color)); font-size: 1.5rem; }
      .headline .icon, .headline svg { color: var(--lu-positive, #3a9a5b); width: 26px; height: 26px; --mdc-icon-size: 26px; flex: none; }
      .bar { height: 10px; margin: 4px 0; border-radius: 5px; overflow: hidden; background: var(--lu-track-off, color-mix(in srgb, var(--primary-text-color) 16%, transparent)); }
      .bar i { display: block; width: 100%; height: 100%; border-radius: inherit; background: var(--lb-accent); transform-origin: left; transition: transform var(--lu-motion-scroll, 300ms) var(--lu-ease, ease-out); }
      .unit[data-phase="paused"] .bar i { background: var(--lu-warning, #d98a1f); }
      .facts { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 2px 0 0; padding: 0; list-style: none; }
      .facts li { display: inline-flex; align-items: center; gap: 5px; font-size: .875rem; line-height: 1.4; font-variant-numeric: tabular-nums; }
      .facts .icon, .facts ha-icon { color: var(--lu-ink-2, var(--secondary-text-color)); --mdc-icon-size: 18px; width: 18px; height: 18px; flex: none; }

      .pill {
        display: inline-flex; align-items: center; gap: 5px; min-height: 28px; padding: 2px 11px 2px 8px; border-radius: var(--lu-radius-pill, 999px); font: inherit; font-size: .8125rem; line-height: 1.25; font-weight: 600; white-space: nowrap;
        color: var(--lu-ink, var(--primary-text-color)); --tone: var(--lu-ink-2, var(--secondary-text-color)); background: color-mix(in srgb, var(--tone) 14%, transparent); border: 1px solid color-mix(in srgb, var(--tone) 32%, transparent);
      }
      .pill[data-tone="warning"] { --tone: var(--lu-warning, #d98a1f); }
      .pill[data-tone="danger"] { --tone: var(--lu-danger, #db4437); }
      .pill[data-tone="live"] { --tone: var(--lb-accent); }
      .pill .icon, .pill ha-icon { color: var(--tone); --mdc-icon-size: 17px; width: 17px; height: 17px; flex: none; }
      button.pill { position: relative; cursor: pointer; }
      button.pill::after { content: ""; position: absolute; inset: -10px 0; }
      .more { margin: -10px -12px -10px auto; }

      .controls { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
      .notice { --tone: var(--lu-warning, #d98a1f); display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 2px 10px; padding: 12px 14px; border-radius: var(--lu-radius-tile, 14px); background: color-mix(in srgb, var(--tone) 12%, transparent); border: 1px solid color-mix(in srgb, var(--tone) 34%, transparent); font-size: .9375rem; line-height: 1.4; }
      .notice.fault { --tone: var(--lu-danger, #db4437); }
      .notice > .icon, .notice > ha-icon { color: var(--tone); --mdc-icon-size: 22px; width: 22px; height: 22px; }
      .notice b { font-weight: 600; overflow-wrap: anywhere; }
      .notice p, .notice liberelie-lu-button { grid-column: 2; margin: 0; }
      .notice liberelie-lu-button { margin-top: 6px; justify-self: start; }
      .pickers { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); gap: 10px; }
      .pickers label { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: .8125rem; color: var(--lu-ink-2, var(--secondary-text-color)); }
      .pickers .field { position: relative; display: block; }
      .pickers select { appearance: none; width: 100%; min-height: 48px; padding: 0 36px 0 14px; border-radius: var(--lu-radius-control, 12px); border: 1px solid var(--lu-edge-raised, var(--divider-color)); background: var(--lu-tile, transparent); color: var(--lu-ink, var(--primary-text-color)); font: inherit; font-size: 1rem; text-overflow: ellipsis; cursor: pointer; }
      .pickers select option { color: var(--primary-text-color); background: var(--lu-sheet, var(--card-background-color)); }
      .pickers select:focus-visible { outline: none; box-shadow: var(--lu-focus-ring, 0 0 0 3px var(--primary-color)); }
      .pickers .field .icon, .pickers .field ha-icon { position: absolute; right: 10px; top: 14px; pointer-events: none; --mdc-icon-size: 20px; width: 20px; height: 20px; }
      .actions { display: flex; flex-wrap: wrap; gap: 10px; min-width: 0; }

      section { margin: 12px 0 20px; }
      section h4 { margin: 0 0 4px; font-size: .875rem; font-weight: 600; color: var(--lu-ink-2, var(--secondary-text-color)); }
      .rows { display: flex; flex-direction: column; }
      .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 12px; width: 100%; min-height: 48px; padding: 10px 0; border: 0; border-top: 1px solid var(--lu-edge, var(--divider-color)); background: none; color: var(--lu-ink, var(--primary-text-color)); font: inherit; font-size: 1rem; line-height: 1.4; text-align: left; }
      .row span:first-child { color: var(--lu-ink-2, var(--secondary-text-color)); }
      .row span:last-child { font-weight: 600; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
      button.row { cursor: pointer; }
      button.row:active { background: var(--lu-material-press-wash, transparent); }

      @media (hover: hover) { button.row:hover, button.pill:hover { background: var(--lu-material-hover-wash, transparent); } }

      /* Wide: the machines stand on each other, or side by side, with their text beside them. */
      @container lb (min-width: 560px) {
        .card { --pad: 24px; }
        .unit { grid-template-columns: 200px minmax(0, 1fr); grid-template-rows: minmax(16px, 1fr) auto auto minmax(16px, 1fr); gap: 0 32px; }
        .picture { grid-row: 1 / -1; }
        .text { grid-area: 2 / 2; }
        .controls { grid-area: 3 / 2; padding-top: 14px; }
        .headline { font-size: 2.25rem; }
        .stacked .unit + .unit { margin: 0; padding: 0; border: 0; }
        .stacked .unit:first-child .picture { align-self: end; }
        .stacked .unit:first-child:not(:last-child) { padding-bottom: 0; }
        .stacked .unit + .unit::before { content: ""; grid-area: 1 / 2; align-self: start; border-top: 1px solid var(--lu-edge, var(--divider-color)); }
        .pickers { grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); }
      }
      @container lb (min-width: 760px) {
        .side { grid-template-columns: repeat(var(--count), minmax(0, 1fr)); gap: 40px; }
        .side .unit { grid-template-columns: 152px minmax(0, 1fr); grid-template-rows: auto auto 1fr; gap: 0 20px; }
        .side .text { grid-area: 1 / 2; }
        .side .controls { grid-area: 2 / 2; }
        .side .unit + .unit { margin: 0; padding: 0; border: 0; }
      }
      @media (prefers-reduced-motion: reduce) { .bar i { transition: none; } }
    `,
  ];

  declare _tick: number;
  declare _sheet: number;
  declare _busy: ReadonlySet<string>;
  protected settings!: CardSettings;
  private hassRef: Hass | undefined;
  private machines: Machine[] = [];
  private registry: unknown[] = [];
  private seen: (HassState | undefined)[] = [];
  private readonly uid = `lb${++serial}`;
  private observer: IntersectionObserver | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private visible = false;

  constructor() {
    super();
    this._tick = 0;
    this._sheet = -1;
    this._busy = new Set();
  }

  protected abstract read(config: RawConfig): CardSettings;

  setConfig(config: RawConfig): void {
    this.settings = this.read(config);
    this.registry = [];
    if (this.hassRef) this.hass = this.hassRef;
    this.requestUpdate();
  }

  get hass(): Hass | undefined { return this.hassRef; }

  /** Home Assistant sets this for every state change in the house. The card looks only at its own entities, and only by identity. */
  set hass(hass: Hass | undefined) {
    this.hassRef = hass;
    if (!hass || !this.settings) return;
    let changed = false;
    // Entities are looked up again when a registry changed, or while a machine has not been found yet.
    if (this.registry[0] !== hass.entities || this.registry[1] !== hass.devices || this.machines.some((m) => !m.entities.status)) {
      this.registry = [hass.entities, hass.devices];
      this.machines = this.settings.machines.map((m) => findMachine(hass, m));
      changed = true;
    }
    const states = [...this.machines.flatMap((m) => Object.values(m.entities)), ...(this.settings.leak ? [this.settings.leak] : [])].map((id) => hass.states[id]);
    changed ||= states.length !== this.seen.length || states.some((s, i) => s !== this.seen[i]);
    this.seen = states;
    if (changed) this.requestUpdate();
  }

  getCardSize(): number { return this.settings?.machines.length === 1 ? 4 : 8; }
  getGridOptions(): Record<string, number | string> { return { columns: 12, min_columns: 6, rows: "auto" }; }

  connectedCallback(): void {
    super.connectedCallback();
    this.observer = new IntersectionObserver((entries) => this.setVisible(entries.at(-1)?.isIntersecting ?? false));
    this.observer.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
    this.setVisible(false);
  }

  /** The "12 min ago" clock and the moving drums run only while the card is on screen. */
  private setVisible(visible: boolean): void {
    clearInterval(this.timer);
    this.timer = visible ? setInterval(() => this._tick++, TICK_MS) : undefined;
    if (visible === this.visible) return;
    this.visible = visible;
    if (this.isConnected) this._tick++;
  }

  private async call(key: string, entity: string, service: string, data: Record<string, unknown> = {}): Promise<void> {
    if (this._busy.has(key) || !this.hassRef) return;
    this._busy = new Set(this._busy).add(key);
    try {
      await this.hassRef.callService(entity.split(".")[0], service, { entity_id: entity, ...data });
    } catch (error) {
      const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "The machine did not accept that.");
      this.dispatchEvent(new CustomEvent("hass-notification", { bubbles: true, composed: true, detail: { message, duration: 6000 } }));
    } finally {
      const next = new Set(this._busy);
      next.delete(key);
      this._busy = next;
    }
  }

  private moreInfo(entityId: string): void {
    this._sheet = -1;
    this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
  }

  protected render(): TemplateResult | typeof nothing {
    const hass = this.hassRef;
    if (!hass || !this.settings) return nothing;
    const { settings } = this;
    const now = Date.now();
    const views = settings.machines.map((m, i) => viewOf(hass, m, this.machines[i], now));
    const open = views[this._sheet];
    return html`<ha-card><liberelie-lu-root mode="card"><div class="card ${this.visible ? "" : "asleep"}">
      ${settings.header ? this.top(views, now) : nothing}
      <div class="machines ${settings.layout === "stacked" ? "stacked" : "side"}" style="--count:${views.length}">${views.map((v, i) => this.unit(v, i))}</div>
    </div>
    <liberelie-lu-sheet .history=${false} engine="native" .open=${live(open !== undefined)} heading=${open?.name ?? ""} subheading=${open?.model ?? ""} @lu-close=${() => (this._sheet = -1)}>${open ? this.sheet(open) : nothing}</liberelie-lu-sheet>
    </liberelie-lu-root></ha-card>`;
  }

  private top(views: MachineView[], now: number): TemplateResult {
    const { title, leak } = this.settings;
    const state = leak ? this.hassRef!.states[leak]?.state : undefined;
    const wet = state === "on";
    return html`<div class="top"><h2>${title}</h2><p class="quiet summary">${summaryOf(views, now, this.hassRef!.locale?.language)}</p>
      ${state === "on" || state === "off" ? html`<button type="button" class="pill" data-tone=${wet ? "danger" : "neutral"} @click=${() => this.moreInfo(leak!)}>${renderIcon(wet ? "mdi:alert" : "mdi:water")}${wet ? "Water on the floor" : "Floor dry"}</button>` : nothing}</div>`;
  }

  private unit(v: MachineView, i: number): TemplateResult {
    const open = () => { if (this.settings.details && v.sections.length) this._sheet = i; else if (this.machines[i].entities.status) this.moreInfo(this.machines[i].entities.status!); };
    const art = v.image ? html`<img src=${v.image} alt="" style="object-fit:${this.settings.imageFit}" />` : machineArt(`${this.uid}-${i}`, v.appliance, v.art);
    return html`<article class="unit" data-phase=${v.phase}>
      <button type="button" class="picture" aria-label="${v.name} details" @click=${open}>${art}</button>
      <div class="text">
        <div class="name"><h3>${v.name}</h3>
          ${v.doorOpen ? html`<span class="pill">${renderIcon("mdi:door-open")}Door open</span>` : nothing}
          ${v.remoteReady && (v.phase === "ready" || v.phase === "idle") ? html`<span class="pill" data-tone="live">${renderIcon("mdi:access-point")}Remote start</span>` : nothing}
          ${this.settings.details && v.sections.length ? html`<liberelie-lu-button class="more" kind="quiet" icon-only icon="mdi:dots-vertical" label="${v.name} details" @click=${open}></liberelie-lu-button>` : nothing}
        </div>
        <div class="main"><span class="headline">${v.phase === "done" ? renderIcon("mdi:check-circle") : nothing}${v.headline}</span>${v.aside ? html`<span class="aside">${v.aside}</span>` : nothing}</div>
        ${v.percent === undefined ? nothing : html`<div class="bar" role="progressbar" aria-label="${v.name} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(v.percent)}><i style="transform:scaleX(${(Math.max(1.5, v.percent) / 100).toFixed(3)})"></i></div>`}
        ${v.detail ? html`<div class="detail">${v.detail}</div>` : nothing}
        ${v.facts.length ? html`<ul class="facts">${v.facts.map((f) => html`<li title=${f.label} aria-label="${f.label}: ${f.text}">${renderIcon(f.icon)}${f.text}</li>`)}</ul>` : nothing}
      </div>
      ${this.controls(v, i)}
    </article>`;
  }

  private controls(v: MachineView, i: number): TemplateResult | typeof nothing {
    const { can } = v;
    const press = (key: string, entity: string) => () => void this.call(`${i}${key}`, entity, entity.startsWith("switch.") ? (key === "off" ? "turn_off" : "turn_on") : "press");
    const button = (key: string, entity: string | undefined, kind: string, icon: string, label: string) =>
      entity ? html`<liberelie-lu-button kind=${kind} icon=${icon} label=${label} ?loading=${this._busy.has(`${i}${key}`)} @click=${press(key, entity)}></liberelie-lu-button>` : nothing;
    const actions = [
      button("start", can.start, "primary", "mdi:play", v.phase === "paused" ? "Continue" : "Start"),
      button("wake", can.wake, "secondary", "mdi:power", "Turn on"),
      can.stop ? html`<liberelie-lu-hold-button kind="secondary" icon="mdi:stop" label="Hold to stop" confirm-label="Stop ${v.name.toLowerCase()}" cancel-label="Keep going" ?busy=${this._busy.has(`${i}stop`)} @lu-confirm=${press("stop", can.stop)}></liberelie-lu-hold-button>` : nothing,
      button("off", can.turnOff, "secondary", "mdi:power", "Turn off"),
    ].filter((a) => a !== nothing);
    if (!v.alert && !v.pickers.length && !actions.length && !v.hint) return nothing;
    return html`<div class="controls">
      ${v.alert ? this.notice(v.alert, i) : nothing}
      ${v.pickers.length ? html`<div class="pickers">${v.pickers.map((p) => this.picker(p, i))}</div>` : nothing}
      ${v.hint ? html`<p class="quiet">${v.hint}</p>` : nothing}
      ${actions.length ? html`<div class="actions">${actions}</div>` : nothing}
    </div>`;
  }

  private picker(p: Picker, i: number): TemplateResult {
    const chosen = p.options.some((o) => o.value === p.value);
    return html`<label>${p.label}<span class="field"><select .value=${live(chosen ? p.value : "")} ?disabled=${this._busy.has(`${i}${p.role}`)} @change=${(e: Event) => void this.call(`${i}${p.role}`, p.entity, "select_option", { option: (e.target as HTMLSelectElement).value })}>
      ${chosen ? nothing : html`<option value="" disabled selected>Choose</option>`}${p.options.map((o) => html`<option value=${o.value} ?selected=${o.value === p.value}>${o.label}</option>`)}
    </select>${renderIcon("mdi:chevron-down")}</span></label>`;
  }

  private notice(a: Alert, i: number): TemplateResult {
    return html`<div class="notice ${a.fault ? "fault" : ""}" role=${a.fault ? "alert" : "status"}>${renderIcon(a.fault ? "mdi:alert" : "mdi:information-outline")}
      <b>${a.code && !a.title.includes(a.code) ? `${a.title} (${a.code})` : a.title}</b>${a.meaning ? html`<p>${a.meaning}</p>` : nothing}${a.remedy ? html`<p>${a.remedy}</p>` : nothing}
      ${a.acknowledge ? html`<liberelie-lu-button kind="secondary" icon="mdi:check" label="Got it" ?loading=${this._busy.has(`${i}ack`)} @click=${() => void this.call(`${i}ack`, a.acknowledge!, "press")}></liberelie-lu-button>` : nothing}</div>`;
  }

  private sheet(v: MachineView): TemplateResult {
    return html`${v.sections.map((s) => html`<section><h4>${s.title}</h4><div class="rows">${s.rows.map((r) => {
      const body = html`<span>${r.label}</span><span>${r.value}</span>`;
      return r.entity ? html`<button type="button" class="row" @click=${() => this.moreInfo(r.entity!)}>${body}</button>` : html`<div class="row">${body}</div>`;
    })}</div></section>`)}
    ${v.dryCare ? html`<liberelie-lu-chip interactive ?selected=${v.dryCare.on} label="DryCare 40" @click=${() => void this.call("care", v.dryCare!.entity, "toggle")}></liberelie-lu-chip>` : nothing}`;
  }
}

export class LibereliePairCard extends LaundryCard {
  static getStubConfig(): RawConfig { return { type: PAIR_TYPE }; }
  static getConfigElement(): HTMLElement { return document.createElement("liberelie-pair-card-editor"); }
  protected read(config: RawConfig): CardSettings { return pairSettings(config); }
}

export class LiberelieCard extends LaundryCard {
  static getStubConfig(): RawConfig { return { type: SINGLE_TYPE, appliance: "washer" }; }
  static getConfigElement(): HTMLElement { return document.createElement("liberelie-card-editor"); }
  protected read(config: RawConfig): CardSettings { return singleSettings(config); }
}

if (!customElements.get("liberelie-pair-card")) customElements.define("liberelie-pair-card", LibereliePairCard);
if (!customElements.get("liberelie-card")) customElements.define("liberelie-card", LiberelieCard);
