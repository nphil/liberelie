/** The two cards' settings, checked and with their defaults filled in. Names from card 1.0 are kept, so existing dashboards need no change. */
export const PAIR_TYPE = "custom:liberelie-pair-card";
export const SINGLE_TYPE = "custom:liberelie-card";

export type Appliance = "washer" | "dryer";

export interface MachineSource {
  appliance: Appliance;
  name: string;
  device?: string;
  prefix?: string;
  entity?: string;
  image?: string;
}

export interface CardSettings {
  title: string;
  header: boolean;
  layout: "stacked" | "side_by_side";
  machines: MachineSource[];
  leak?: string;
  imageFit: "contain" | "cover";
  details: boolean;
  /** Only the one-machine card: joins its corners to the card above or below. */
  stackPosition: "standalone" | "top" | "bottom";
}

export type RawConfig = Record<string, unknown> & { type?: string };

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);
/** Only pictures a browser may load as an image; anything else (`javascript:` and the like) is dropped. */
const picture = (value: unknown): string | undefined => {
  const url = text(value);
  return url && /^(https?:\/\/|\/|data:image\/)/i.test(url) ? url : undefined;
};

function source(c: RawConfig, appliance: Appliance, key: string): MachineSource {
  const pre = key ? `${key}_` : "";
  return {
    appliance,
    name: text(c[`${pre}name`]) ?? (appliance === "dryer" ? "Dryer" : "Washer"),
    device: text(c[`${pre}device_id`]),
    prefix: text(c[`${pre}prefix`])?.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""),
    entity: text(c[`${pre}entity`]),
    image: picture(key ? c[`${pre}image`] : c.custom_image),
  };
}

export function pairSettings(raw: RawConfig | undefined): CardSettings {
  const c = raw ?? {};
  const dryer = source(c, "dryer", "dryer");
  const washer = source(c, "washer", "washer");
  return {
    title: text(c.title) ?? "Laundry",
    header: c.show_header !== false,
    layout: c.layout === "side_by_side" ? "side_by_side" : "stacked",
    machines: c.stack_order === "washer_top" || (c.layout === "side_by_side" && c.stack_order === undefined) ? [washer, dryer] : [dryer, washer],
    leak: text(c.leak_entity),
    imageFit: c.image_fit === "cover" ? "cover" : "contain",
    details: c.show_diagnostics !== false,
    stackPosition: "standalone",
  };
}

export function singleSettings(raw: RawConfig | undefined): CardSettings {
  const c = raw ?? {};
  return {
    title: "",
    header: false,
    layout: "side_by_side",
    machines: [source(c, c.appliance === "dryer" ? "dryer" : "washer", "")],
    imageFit: c.image_fit === "cover" ? "cover" : "contain",
    details: c.show_diagnostics !== false,
    stackPosition: c.stack_position === "top" || c.stack_position === "bottom" ? c.stack_position : "standalone",
  };
}
