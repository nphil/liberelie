/** A small Home Assistant with a washer and a dryer in a chosen situation. Values and names are what the real W1 and T1 report. */
import type { Hass, HassState } from "../../src/core/hass.ts";

type Values = Record<string, string | [string, Record<string, unknown>]>;
const MIN = 60_000;
const iso = (offsetMin: number) => new Date(Date.now() + offsetMin * MIN).toISOString();
const none: [string, Record<string, unknown>] = ["none", { code: null, severity: "none", title: null, meaning: null, remedy: null, error_ids: [], ids: [] }];
const programs = ["normal", "cottons", "delicates", "express", "white_items", "cottons_hygiene", "drain_spin"];

const base: Values = {
  "sensor.status": "off", "sensor.program_id": "unknown", "sensor.program_phase": "unknown", "sensor.remaining_minutes": "unknown", "sensor.elapsed_minutes": "unknown", "sensor.start_in_minutes": "unknown",
  "sensor.progress": "unknown", "sensor.finish_time": "unknown", "sensor.target_temperature": ["unknown", { unit_of_measurement: "°F" }], "sensor.notification": none,
  "sensor.hours_of_operation": ["929.8", { unit_of_measurement: "h" }], "sensor.signal_percentage": ["71", { unit_of_measurement: "%" }], "sensor.push_mode": "push_active", "sensor.lifetime_energy": ["736.639", { unit_of_measurement: "kWh" }],
  "binary_sensor.door_open": "off", "binary_sensor.running": "off", "binary_sensor.failure": "off", "binary_sensor.info": "off", "binary_sensor.mobile_start": "off",
  "switch.power_switch": "off", "button.wake": "unknown", "button.start_process": "unknown", "button.stop_process": "unknown", "button.acknowledge_notification": "unavailable",
};
const washerOff: Values = { ...base, "sensor.spin_speed": ["unknown", { unit_of_measurement: "rpm" }], "sensor.last_cycle": ["cottons", { finished_at: iso(-1500), duration_min: 62, energy_kwh: 0.71, water_l: 48 }], "sensor.lifetime_water": ["12840", { unit_of_measurement: "gal" }], "select.program": ["unknown", { options: programs }] };
const dryerOff: Values = { ...base, "sensor.drying_step": "normal", "sensor.last_cycle": ["bed_linen", { finished_at: iso(-12), duration_min: 40, energy_kwh: 0.382, water_l: 0 }] };
const on = { "switch.power_switch": "on" };
const washing: Values = { ...washerOff, ...on, "sensor.status": "in_use", "binary_sensor.running": "on", "sensor.program_id": "cottons", "sensor.program_phase": "main_wash", "sensor.remaining_minutes": "42", "sensor.elapsed_minutes": "20", "sensor.progress": "32", "sensor.finish_time": iso(42), "sensor.target_temperature": ["104", { unit_of_measurement: "°F" }], "sensor.spin_speed": ["1200", { unit_of_measurement: "rpm" }] };
const drying: Values = { ...dryerOff, ...on, "sensor.status": "in_use", "binary_sensor.running": "on", "sensor.program_id": "bed_linen", "sensor.program_phase": "drying", "sensor.remaining_minutes": "68", "sensor.elapsed_minutes": "12", "sensor.progress": "15", "sensor.finish_time": iso(68) };
const dried: Values = { ...dryerOff, ...on, "sensor.status": "program_ended", "sensor.program_id": "bed_linen", "sensor.program_phase": "finished", "sensor.remaining_minutes": "0", "sensor.progress": "100" };
const ready: Values = { ...washerOff, ...on, "sensor.status": "programmed", "sensor.program_id": "normal", "sensor.remaining_minutes": "59", "binary_sensor.mobile_start": "on", "select.program": ["normal", { options: programs }], "select.wash_temperature": ["40 °C", { options: ["Cold", "30 °C", "40 °C"] }], "select.wash_spin_speed": ["1200 rpm", { options: ["No spin", "600 rpm", "800 rpm", "1200 rpm"] }], "select.wash_soiling": ["2", { options: ["1", "2"] }] };

export const SCENARIOS: Record<string, { washer?: Values; dryer?: Values; leak?: string }> = {
  now: { washer: { ...washerOff, "binary_sensor.door_open": "on" }, dryer: dried },
  running: { washer: washing, dryer: drying },
  spin: { washer: { ...washing, "sensor.program_phase": "spin", "sensor.remaining_minutes": "6", "sensor.progress": "91", "sensor.finish_time": iso(6) }, dryer: dryerOff },
  ready: { washer: ready, dryer: { ...dryerOff, ...on, "sensor.status": "on", "sensor.program_id": "normal" } },
  fault: { washer: { ...washing, "sensor.status": "failure", "binary_sensor.failure": "on", "sensor.notification": ["drain", { code: "F11", severity: "fault", title: "Water is not draining", meaning: "The washer could not pump the water out.", remedy: "Clean the drain filter behind the lower left flap, then check the drain hose for kinks." }] }, dryer: { ...dried, "binary_sensor.info": "on", "button.acknowledge_notification": "unknown", "sensor.notification": ["filter", { code: "F66", severity: "info", title: "Clean the airways", meaning: "", remedy: "Clean the lint filters and rinse the plinth filter." }] }, leak: "on" },
  paused: { washer: { ...washing, "sensor.status": "pause" }, dryer: { ...dryerOff, ...on, "sensor.status": "waiting_to_start", "sensor.program_id": "towels", "sensor.start_in_minutes": "130", "sensor.finish_time": iso(200) } },
  offline: { washer: Object.fromEntries(Object.keys(washerOff).map((k) => [k, "unavailable"])), dryer: { ...dryerOff, "sensor.last_cycle": "unknown" } },
  missing: {},
};

export class FakeHass implements Hass {
  states: Record<string, HassState | undefined> = {};
  entities: NonNullable<Hass["entities"]> = {};
  devices: NonNullable<Hass["devices"]> = {};
  locale = { language: "en-US" };
  themes: Hass["themes"] = { darkMode: true };
  calls: unknown[][] = [];
  fail = "";

  constructor(name = "now") {
    const scene = SCENARIOS[name] ?? SCENARIOS.now;
    this.states["binary_sensor.leak"] = { entity_id: "binary_sensor.leak", state: scene.leak ?? "off", attributes: { device_class: "moisture" } };
    for (const kind of ["washer", "dryer"] as const) {
      const values = scene[kind];
      if (!values) continue;
      this.devices[kind] = { id: kind, name: kind === "washer" ? "Washer" : "Dryer", manufacturer: "Miele", model: kind === "washer" ? "Washing machine" : "Tumble dryer", model_id: kind === "washer" ? "WXD160" : "TXD160WP" };
      for (const [key, v] of Object.entries(values)) {
        const [domain, translation_key] = key.split(".");
        const entity_id = `${domain}.laundry_room_${kind}_${translation_key}`;
        const [state, attributes] = Array.isArray(v) ? v : [v, {}];
        this.states[entity_id] = { entity_id, state, attributes };
        this.entities[entity_id] = { entity_id, platform: "liberelie", device_id: kind, translation_key };
      }
    }
  }

  async callService(domain: string, service: string, data?: Record<string, unknown>): Promise<void> {
    this.calls.push([domain, service, data]);
    await new Promise((r) => setTimeout(r, 400));
    if (this.fail) throw new Error(this.fail);
  }
}
