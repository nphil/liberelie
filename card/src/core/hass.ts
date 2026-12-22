/** The slice of Home Assistant's frontend `hass` object the card uses. Small and local so the core needs no Home Assistant types and a test can fake it. */

export interface HassState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed?: string;
  last_updated?: string;
}

/** An entry of `hass.entities` (the frontend's entity registry display list). */
export interface HassEntityEntry {
  entity_id: string;
  platform?: string;
  device_id?: string | null;
  translation_key?: string;
}

export interface HassDevice {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  model_id?: string | null;
}

export interface Hass {
  states: Record<string, HassState | undefined>;
  entities?: Record<string, HassEntityEntry | undefined>;
  devices?: Record<string, HassDevice | undefined>;
  locale?: { language?: string };
  themes?: { darkMode?: boolean };
  formatEntityState?(state: HassState, value?: string): string;
  /** Home Assistant's own service call; it rejects with the integration's error (its translated message). */
  callService(domain: string, service: string, data?: Record<string, unknown>, target?: { entity_id: string | string[] }): Promise<unknown>;
}

/** A state with a real value in it. */
export const known = (s: HassState | undefined): s is HassState => s !== undefined && s.state !== "" && s.state !== "unknown" && s.state !== "unavailable";
