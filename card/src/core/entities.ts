/** Finds each machine's entities. By device and the integration's own keys first (they survive a rename), then by the end of the entity id. */
import type { Appliance, MachineSource } from "./config.ts";
import type { Hass, HassDevice } from "./hass.ts";

/** role -> [domain, the integration's translation key, entity id endings] */
const ROLES = {
  status: ["sensor", "status", "status"],
  program: ["sensor", "program_id", "program_id"],
  phase: ["sensor", "program_phase", "program_phase"],
  remaining: ["sensor", "remaining_minutes", "remaining"],
  elapsed: ["sensor", "elapsed_minutes", "elapsed"],
  startIn: ["sensor", "start_in_minutes", "start_in"],
  progress: ["sensor", "progress", "progress"],
  finish: ["sensor", "finish_time", "finish_time"],
  temperature: ["sensor", "target_temperature", "target_temperature"],
  spin: ["sensor", "spin_speed", "spin_speed"],
  dryness: ["sensor", "drying_step", "drying_step"],
  notice: ["sensor", "notification", "active_notification"],
  lastCycle: ["sensor", "last_cycle", "last_cycle"],
  energy: ["sensor", "lifetime_energy", "lifetime_energy_consumption"],
  water: ["sensor", "lifetime_water", "lifetime_water_consumption"],
  hours: ["sensor", "hours_of_operation", "hours_of_operation"],
  wifi: ["sensor", "signal_percentage", "wifi_signal"],
  push: ["sensor", "push_mode", "push_status"],
  door: ["binary_sensor", "door_open", "door"],
  running: ["binary_sensor", "running", "running"],
  failure: ["binary_sensor", "failure", "failure"],
  info: ["binary_sensor", "info", "notification"],
  mobileStart: ["binary_sensor", "mobile_start", "mobile_start"],
  power: ["switch", "power_switch", "power"],
  dryCare: ["switch", "drycare_40", "drycare_40"],
  wake: ["button", "wake", "wake"],
  start: ["button", "start_process", "start"],
  stop: ["button", "stop_process", "stop_remote"],
  acknowledge: ["button", "acknowledge_notification", "acknowledge_notification"],
  programSelect: ["select", "program", "programme"],
  drynessSelect: ["select", "drying_step", "drying_step"],
  washTemperature: ["select", "wash_temperature", "wash_temperature"],
  washSpin: ["select", "wash_spin_speed", "wash_spin_speed"],
  washSoil: ["select", "wash_soiling", "soiling_level"],
} as const satisfies Record<string, readonly [string, string, string]>;

export type Role = keyof typeof ROLES;
export type Entities = Partial<Record<Role, string>>;

export interface Machine {
  device?: HassDevice;
  entities: Entities;
}

const PLATFORM = "liberelie";

/** The kind of machine a device is, from its model or name: Miele's own type codes start with W (washer) or T (tumble dryer). */
export function applianceOf(device: HassDevice): Appliance | undefined {
  const words = `${device.model ?? ""} ${device.model_id ?? ""} ${device.name ?? ""}`;
  if (/dry(er|ing)|\bT[A-Z]{1,2}\s?\d/i.test(words)) return "dryer";
  if (/wash(er|ing)|\bW[A-Z]{1,2}\s?\d/i.test(words)) return "washer";
  return undefined;
}

export function devicesOf(hass: Hass): HassDevice[] {
  const ids = new Set(Object.values(hass.entities ?? {}).filter((e) => e?.platform === PLATFORM).map((e) => e!.device_id));
  return [...ids].map((id) => (id ? hass.devices?.[id] : undefined)).filter((d): d is HassDevice => d !== undefined);
}

function deviceFor(hass: Hass, source: MachineSource): string | undefined {
  if (source.device && hass.devices?.[source.device]) return source.device;
  if (source.entity) return hass.entities?.[source.entity]?.device_id ?? undefined;
  if (source.prefix) {
    const status = hass.entities?.[`sensor.${source.prefix}_status`];
    return status?.device_id ?? undefined;
  }
  return devicesOf(hass).find((d) => applianceOf(d) === source.appliance)?.id;
}

export function findMachine(hass: Hass, source: MachineSource): Machine {
  const id = deviceFor(hass, source);
  const entities: Entities = {};
  const entries = id ? Object.values(hass.entities ?? {}).filter((e) => e?.device_id === id) : [];
  for (const [role, [domain, key, ending]] of Object.entries(ROLES) as [Role, (typeof ROLES)[Role]][]) {
    const mine = entries.filter((e) => e!.entity_id.startsWith(`${domain}.`));
    const hit = mine.find((e) => e!.translation_key === key)?.entity_id ?? mine.find((e) => e!.entity_id.endsWith(`_${ending}`))?.entity_id;
    const guess = source.prefix ? `${domain}.${source.prefix}_${ending}` : undefined;
    const found = hit ?? (guess && hass.states[guess] ? guess : undefined);
    if (found) entities[role] = found;
  }
  return { device: id ? hass.devices?.[id] : undefined, entities };
}
