/** `custom:liberelie-pair-card` (washer and dryer, stacked or side by side) and `custom:liberelie-card` (one machine). Each draws again only when one of its own entities changed,
 *  and only the parts that changed: menus stay open and the drums keep turning. */
import { LitElement, html, nothing } from "lit";
import type { TemplateResult } from "lit";
import { live } from "lit/directives/live.js";
import { machineArt } from "./art/machine.ts";
import type { CardSettings, RawConfig } from "./core/config.ts";
import { PAIR_TYPE, SINGLE_TYPE, pairSettings, singleSettings } from "./core/config.ts";
import type { Machine } from "./core/entities.ts";
import { findMachine } from "./core/entities.ts";
import type { Hass, HassState } from "./core/hass.ts";
import type { MachineView } from "./core/model.ts";
import { summaryOf, viewOf } from "./core/model.ts";
import { styles } from "./styles.ts";

const TICK_MS = 30_000;
/** How long "Really stop?" waits. */
const ARMED_MS = 4_000;
let serial = 0;

const DOOR_OPEN = html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13.5h10"/><path d="M4.5 13.500V3.500l5.5-1.200v11.2"/><path d="M10 4h1.800v9.5"/></svg>`;
const DOOR_CLOSED = html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13.500h10"/><rect x="4.5" y="2.5" width="7" height="11" rx="0.8"/></svg>`;
const ALERT = html`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 14 13H2L8 2.200Z"/><path d="M8 6.300v3.2"/><circle cx="8" cy="11.4" r="0.6" fill="currentColor" stroke="none"/></svg>`;

abstract class LaundryCard extends LitElement {
  static properties = { _tick: { state: true }, _busy: { state: true }, _armed: { state: true } };
  static styles = styles;

  declare _tick: number;
  declare _busy: ReadonlySet<string>;
  declare _armed: string;
  protected settings!: CardSettings;
  private hassRef: Hass | undefined;
  private machines: Machine[] = [];
  private registry: unknown[] = [];
  private seen: unknown[] = [];
  private readonly uid = `lb${++serial}`;
  private observer: IntersectionObserver | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private armedTimer: ReturnType<typeof setTimeout> | undefined;
  private visible = false;

  constructor() {
    super();
    this._tick = 0;
    this._busy = new Set();
    this._armed = "";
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
    const seen: unknown[] = [hass.themes?.darkMode, ...[...this.machines.flatMap((m) => Object.values(m.entities)), ...(this.settings.leak ? [this.settings.leak] : [])].map((id): HassState | undefined => hass.states[id])];
    changed ||= seen.length !== this.seen.length || seen.some((s, i) => s !== this.seen[i]);
    this.seen = seen;
    if (!changed) return;
    this.dataset.theme = (hass.themes?.darkMode ?? matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
    this.requestUpdate();
  }

  getCardSize(): number { return this.settings?.machines.length === 1 ? 4 : this.settings?.layout === "side_by_side" ? 5 : 8; }
  getGridOptions(): Record<string, number | string> { return { columns: 12, min_columns: 6, rows: "auto" }; }

  connectedCallback(): void {
    super.connectedCallback();
    this.observer = new IntersectionObserver((entries) => this.setVisible(entries.at(-1)?.isIntersecting ?? false));
    this.observer.observe(this);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer?.disconnect();
    clearTimeout(this.armedTimer);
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
      const message = (error as { message?: string } | undefined)?.message ?? "The machine did not accept that.";
      this.dispatchEvent(new CustomEvent("hass-notification", { bubbles: true, composed: true, detail: { message, duration: 6000 } }));
    } finally {
      const next = new Set(this._busy);
      next.delete(key);
      this._busy = next;
    }
  }

  /** Stopping a load cannot be undone, so the button asks once, in place. */
  private stop(key: string, entity: string): void {
    clearTimeout(this.armedTimer);
    if (this._armed === key) {
      this._armed = "";
      void this.call(key, entity, "press");
      return;
    }
    this._armed = key;
    this.armedTimer = setTimeout(() => { this._armed = ""; }, ARMED_MS);
  }

  private moreInfo(entityId: string | undefined): void {
    if (entityId) this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId } }));
  }

  protected render(): TemplateResult | typeof nothing {
    const hass = this.hassRef;
    if (!hass || !this.settings) return nothing;
    const { settings } = this;
    const now = Date.now();
    const views = settings.machines.map((m, i) => viewOf(hass, m, this.machines[i], now));
    const stacked = settings.layout === "stacked" && views.length > 1;
    return html`<ha-card data-layout=${stacked ? "stacked" : "side_by_side"} data-stack-pos=${settings.stackPosition} class=${this.visible ? "" : "asleep"}>
      ${settings.header ? this.head(views) : nothing}
      ${stacked
        ? html`<div class="ml-stacked-grid">
            <div class="ml-tower-col">${this.tower(views[0], 0)}<div class="ml-tower-kit" aria-hidden="true"></div>${this.tower(views[1], 1)}</div>
            ${this.unit(views[0], 0, "top")}<div class="ml-unit-divider" aria-hidden="true"></div>${this.unit(views[1], 1, "bottom")}
          </div>`
        : html`<div class="ml-pair-body" data-layout=${views.length > 1 ? "side_by_side" : "single"}>${views.map((v, i) => this.unit(v, i))}</div>`}
    </ha-card>`;
  }

  private head(views: MachineView[]): TemplateResult {
    const { title, leak } = this.settings;
    const state = leak ? this.hassRef!.states[leak]?.state : undefined;
    const wet = state === "on";
    const label = wet ? "Leak detected" : state === "off" ? "Floor dry" : "Leak sensor offline";
    return html`<div class="ml-pair-head"><div class="ml-pair-title-wrap"><h2 class="ml-pair-title">${title}</h2><span class="ml-pair-sub">${summaryOf(views, this.hassRef!.locale?.language)}</span></div>
      <div class="ml-head-badges">${leak ? html`<button type="button" class="ml-leak-pill" data-wet=${wet} data-offline=${state !== "on" && state !== "off"} @click=${() => this.moreInfo(leak)}><span class="dot"></span><span>${label}</span></button>` : nothing}</div></div>`;
  }

  private art(v: MachineView, place: string): TemplateResult {
    return v.image ? html`<img class="ml-custom-img" src=${v.image} data-fit=${this.settings.imageFit} alt="" />` : machineArt(`${this.uid}-${place}`, v);
  }

  private vars = (v: MachineView) => `--ml-unit-accent:var(${v.appliance === "dryer" ? "--ml-dry" : "--ml-wash"});--ml-spin-dur:${v.spinDur};--ml-spin-sheen:${v.spinSheen}`;

  /** One machine of the tower (wide cards). */
  private tower(v: MachineView, i: number): TemplateResult {
    return html`<button type="button" class="ml-tower-slot" data-motion=${v.motion} data-door=${v.door?.open ? "open" : "closed"} data-offline=${v.offline} style=${this.vars(v)} aria-label="${v.title}: ${v.statusLabel}" @click=${() => this.moreInfo(v.statusEntity)}>${this.art(v, `t${i}`)}</button>`;
  }

  private unit(v: MachineView, i: number, slot = ""): TemplateResult {
    return html`<section class="ml-unit ${slot ? "ml-stacked-unit" : ""}" data-motion=${v.motion} data-door=${v.door?.open ? "open" : "closed"} data-offline=${v.offline} style=${this.vars(v)}>
      <button type="button" class="ml-visual" aria-label="${v.title}: ${v.statusLabel}" @click=${() => this.moreInfo(v.statusEntity)}>${this.art(v, `u${i}`)}</button>
      <div class="ml-info" data-slot=${slot}>
        <div class="ml-top-row"><div class="ml-name-block"><div class="ml-name">${v.title}</div><div class="ml-series">${v.series}</div></div>
          <div class="ml-top-badges">
            ${v.alert ? html`<button type="button" class="ml-alert-pill" data-severity=${v.alert.severity} @click=${() => this.moreInfo(v.alert!.entity)}>${ALERT}<span>${v.alert.code}</span></button>` : nothing}
            ${v.door ? html`<button type="button" class="ml-door-pill" data-open=${v.door.open} data-asleep=${v.door.asleep} @click=${() => this.moreInfo(v.door!.entity)}>${v.door.open ? DOOR_OPEN : DOOR_CLOSED}<span>${v.door.label}</span></button>` : nothing}
            <div class="ml-status-badge" data-tone=${v.statusTone}><span class="sdot"></span><span>${v.statusLabel}</span></div>
          </div></div>
        ${this.alert(v, i)}
        <div class="ml-cycle"><div class="ml-cycle-main"><div class="ml-program-line">${v.program}${v.phase ? html`<span class="ml-phase-inline"> · ${v.phase}</span>` : nothing}</div>${v.time ? html`<div class="ml-time-big">${v.time}</div>` : nothing}</div>
          <div class="ml-cycle-sub"><span>${v.sub}</span>${v.percent === undefined ? nothing : html`<span>${Math.round(v.percent)}%</span>`}</div>
          ${v.percent === undefined ? nothing : html`<div class="ml-progress-track" role="progressbar" aria-label="${v.title} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(v.percent)}><div class="ml-progress-fill" style="transform:scaleX(${(Math.max(1.5, v.percent) / 100).toFixed(3)})"></div></div>`}
        </div>
        ${v.chips.length ? html`<div class="ml-chips">${v.chips.map((c) => html`<span class="ml-chip" data-warn=${c.tone === "warn"} data-ok=${c.tone === "ok"}>${c.text}</span>`)}</div>` : nothing}
        ${this.controls(v, i)}
        ${this.settings.details && v.footer.length ? html`<div class="ml-foot">${v.footer.map((f, n) => html`<span>${n === 0 && v.live ? html`<span class="ml-lan-dot"></span>` : nothing}${f}</span>`)}</div>` : nothing}
      </div>
    </section>`;
  }

  private alert(v: MachineView, i: number): TemplateResult | typeof nothing {
    const a = v.alert;
    if (!a) return nothing;
    return html`<div class="ml-alert-banner" data-severity=${a.severity} role=${a.severity === "fault" ? "alert" : "status"}>
      <div class="ml-alert-head"><span class="ml-alert-code">${a.code}</span><span>${a.title}</span></div>
      ${a.meaning ? html`<div class="ml-alert-desc">${a.meaning}</div>` : nothing}${a.remedy ? html`<div class="ml-alert-remedy">${a.remedy}</div>` : nothing}
      ${v.acknowledge ? html`<div class="ml-controls ml-ack">${this.button(`${i}ack`, "", "Acknowledge", true, () => void this.call(`${i}ack`, v.acknowledge!, "press"))}</div>` : nothing}
    </div>`;
  }

  private button(key: string, look: string, label: string, enabled: boolean, press: () => void): TemplateResult {
    const armed = this._armed === key;
    return html`<button type="button" class="ml-btn ${look}" ?disabled=${!enabled} data-busy=${this._busy.has(key)} data-armed=${armed} aria-busy=${this._busy.has(key)} @click=${press}>${armed ? "Really stop?" : label}</button>`;
  }

  private controls(v: MachineView, i: number): TemplateResult | typeof nothing {
    const { power, start, stop, dryCare } = v;
    if (!power && !start && !stop && !v.pickers.length && !dryCare) return nothing;
    return html`<div class="ml-controls">
      ${power ? this.button(`${i}power`, "", power.label, true, () => void this.call(`${i}power`, power.entity, power.entity.startsWith("switch.") ? (power.on ? "turn_off" : "turn_on") : "press")) : nothing}
      ${start ? this.button(`${i}start`, "ml-btn-primary", "Start", start.enabled, () => void this.call(`${i}start`, start.entity, "press")) : nothing}
      ${stop ? this.button(`${i}stop`, "ml-btn-danger", "Stop", stop.enabled, () => this.stop(`${i}stop`, stop.entity)) : nothing}
      ${v.pickers.map((p) => {
        const chosen = p.options.some((o) => o.value === p.value);
        return html`<span class="ml-select-wrap"><select class="ml-select" aria-label="${v.title} ${p.label.toLowerCase()}" title=${p.label} .value=${live(chosen ? p.value : "")} ?disabled=${this._busy.has(`${i}${p.role}`)}
          @change=${(e: Event) => void this.call(`${i}${p.role}`, p.entity, "select_option", { option: (e.target as HTMLSelectElement).value })}>
          ${chosen ? nothing : html`<option value="" disabled selected>${p.label}</option>`}${p.options.map((o) => html`<option value=${o.value} ?selected=${o.value === p.value}>${o.label}</option>`)}</select></span>`;
      })}
      ${dryCare ? this.button(`${i}care`, dryCare.on ? "ml-btn-active" : "", "DryCare 40", true, () => void this.call(`${i}care`, dryCare.entity, "toggle")) : nothing}
    </div>`;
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
