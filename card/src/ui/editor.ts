/** The cards' visual editors: Home Assistant's own form, so pickers for devices and entities look and work as everywhere else. */
import { LitElement, html, nothing } from "lit";
import type { TemplateResult } from "lit";
import type { RawConfig } from "../core/config.ts";
import type { Hass } from "../core/hass.ts";

type Field = { name: string; selector: Record<string, unknown> };
const device: Record<string, unknown> = { device: { filter: { integration: "liberelie" } } };
const choice = (...options: [string, string][]) => ({ select: { mode: "dropdown", options: options.map(([value, label]) => ({ value, label })) } });

const PAIR: Field[] = [
  { name: "title", selector: { text: {} } },
  { name: "layout", selector: choice(["stacked", "Stacked"], ["side_by_side", "Side by side"]) },
  { name: "stack_order", selector: choice(["dryer_top", "Dryer first"], ["washer_top", "Washer first"]) },
  { name: "washer_device_id", selector: device },
  { name: "washer_name", selector: { text: {} } },
  { name: "dryer_device_id", selector: device },
  { name: "dryer_name", selector: { text: {} } },
  { name: "leak_entity", selector: { entity: { filter: { domain: "binary_sensor", device_class: "moisture" } } } },
  { name: "show_header", selector: { boolean: {} } },
  { name: "show_diagnostics", selector: { boolean: {} } },
];
const SINGLE: Field[] = [
  { name: "appliance", selector: choice(["washer", "Washer"], ["dryer", "Dryer"]) },
  { name: "device_id", selector: device },
  { name: "name", selector: { text: {} } },
  { name: "custom_image", selector: { text: {} } },
  { name: "show_diagnostics", selector: { boolean: {} } },
];
const LABELS: Record<string, string> = {
  title: "Title", layout: "Arrangement", stack_order: "Order", washer_device_id: "Washer", washer_name: "Washer name", dryer_device_id: "Dryer", dryer_name: "Dryer name",
  leak_entity: "Leak sensor", show_header: "Show the title row", show_diagnostics: "Show connection and totals", appliance: "Machine", device_id: "Device", name: "Name", custom_image: "Picture address (optional)",
};
const DEFAULTS: RawConfig = { title: "Laundry", layout: "stacked", stack_order: "dryer_top", show_header: true, show_diagnostics: true, appliance: "washer" };

class Editor extends LitElement {
  static properties = { hass: { attribute: false }, _config: { state: true } };
  declare hass: Hass | undefined;
  declare _config: RawConfig | undefined;
  protected fields: Field[] = PAIR;

  setConfig(config: RawConfig): void { this._config = config; }

  private change(event: CustomEvent<{ value: RawConfig }>): void {
    event.stopPropagation();
    const config = { ...this._config };
    for (const { name } of this.fields) {
      const value = event.detail.value[name];
      // A setting left at its default, or emptied, is not written into the dashboard.
      if (value === undefined || value === "" || value === DEFAULTS[name]) delete config[name];
      else config[name] = value;
    }
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  protected render(): TemplateResult | typeof nothing {
    if (!this.hass || !this._config) return nothing;
    const data = Object.fromEntries(this.fields.map(({ name }) => [name, this._config![name] ?? DEFAULTS[name]]));
    return html`<ha-form .hass=${this.hass} .data=${data} .schema=${this.fields} .computeLabel=${(f: Field) => LABELS[f.name]} @value-changed=${this.change}></ha-form>`;
  }
}

class PairEditor extends Editor {}
class SingleEditor extends Editor { protected fields = SINGLE; }

if (!customElements.get("liberelie-pair-card-editor")) customElements.define("liberelie-pair-card-editor", PairEditor);
if (!customElements.get("liberelie-card-editor")) customElements.define("liberelie-card-editor", SingleEditor);
