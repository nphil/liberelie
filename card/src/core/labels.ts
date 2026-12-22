/** Plain names for the codes Miele uses, as the W1 and T1 panels print them. Anything missing falls back to Home Assistant's own translation, then to the code in words. */
export const PROGRAMS: Record<string, string> = {
  no_program: "No program", normal: "Normal", cottons: "Cottons", cottons_eco: "Cottons eco",
  cottons_hygiene: "Sanitize", whites: "Extra white", white_items: "Extra white",
  delicates: "Delicates", hand_wash: "Handwash", woollens: "Woolens",
  woollens_handcare: "Woolens / silks", silks: "Silks", silks_handcare: "Silks",
  shirts: "Dress shirts", denim: "Darks / denims", dark_garments: "Darks / denims",
  dark_jeans: "Darks / denims", express: "Express", express_20: "Express 20",
  quick_power_wash: "QuickPowerWash", quick_power_dry: "QuickPowerDry",
  outerwear: "Outdoor", outdoor_garments: "Outdoor", proofing: "Proofing",
  drain_spin: "Drain / spin", rinse: "Rinse", bed_linen: "Bed linens",
  smoothing: "Smoothing", steam_smoothing: "Steam smoothing", gentle_smoothing: "Gentle smoothing",
  warm_air: "Time dry", cool_air: "Cool air", automatic: "Automatic",
  automatic_plus: "Automatic plus", minimum_iron: "Wrinkle-free", clean_machine: "Clean machine",
  sportswear: "Sportswear", towels: "Towels", pillows: "Pillows",
  downs_duvets: "Downs / duvets", down_duvets: "Downs / duvets",
  eco: "Eco", eco_40_60: "Eco 40-60", hygiene: "Hygiene", mobile_start: "MobileStart",
};

export const PHASES: Record<string, string> = {
  not_running: "", pre_wash: "Pre-wash", soak: "Soaking", main_wash: "Washing",
  hygiene: "Sanitizing", disinfecting: "Disinfecting", rinse: "Rinsing", rinses: "Rinsing",
  rinse_hold: "Rinse hold", drain: "Draining", spin: "Spinning", thermo_spin: "Thermo spin",
  drying: "Drying", hygiene_drying: "Hygiene drying", timed_drying: "Timed drying",
  perfect_dry_active: "PerfectDry", warm_air: "Warm air", cooling_down: "Cooling down",
  comfort_cooling: "Comfort cooling", safety_cooling: "Safety cooling", anti_crease: "Anti-crease",
  steam_smoothing: "Steam smoothing", smoothing: "Smoothing", finished: "Finished",
  paused: "Paused", cancelled: "Cancelled", automatic_start: "Starting",
  program_running: "Running", extra_dry: "Extra dry", normal: "Normal dry",
  normal_plus: "Normal+ dry", hand_iron: "Hand iron", hand_iron_1: "Hand iron",
  hand_iron_2: "Hand iron", machine_iron: "Rotary iron", slightly_dry: "Slightly dry",
};

export const DRYING_STEPS: Record<string, string> = {
  extra_dry: "Extra dry", normal_plus: "Normal+ dry", normal: "Normal dry",
  hand_iron_1: "Hand iron 1", hand_iron_2: "Hand iron 2",
  machine_iron: "Rotary iron", slightly_dry: "Slightly dry", smoothing: "Smoothing",
};

/** Where the program dial points, in degrees from the top. */
export const WASHER_DIAL: Record<string, number> = {
  normal: -26, cottons: -26, delicates: -52, cottons_hygiene: -78, hygiene: -78,
  hand_wash: -104, woollens: -104, silks: -104, shirts: -130, denim: -154, dark_garments: -154,
  mobile_start: 26, express: 52, express_20: 52, white_items: 78, whites: 78,
  outerwear: 104, outdoor_garments: 104, proofing: 130, drain_spin: 154, rinse: 154,
};

export const DRYER_DIAL: Record<string, number> = {
  normal: -26, cottons: -26, delicates: -52, bed_linen: -78,
  woollens_handcare: -104, woollens: -104, silks_handcare: -104, shirts: -130, denim: -154,
  mobile_start: 26, smoothing: 52, steam_smoothing: 52, gentle_smoothing: 52,
  express: 78, outerwear: 104, proofing: 130, warm_air: 154, cool_air: 154,
};

export const humanize = (code: string): string => {
  const words = code.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
