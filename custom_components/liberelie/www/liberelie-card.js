/**
 * Liberelie Laundry Card (Lucent Edition) — zero-dependency ES module for Home Assistant.
 * Bundled with Liberelie (https://github.com/nphil/liberelie) and auto-registered at
 * /liberelie_static/liberelie-card.js.
 *
 * Elements:
 *   - custom:liberelie-pair-card  (Washer + Dryer flush stacked tower OR side-by-side)
 *   - custom:liberelie-card       (Single Washer or Dryer card)
 */
const CARD_VERSION = "1.0.1";

const STATUS_META = {
  off: { label: "Off", tone: "idle" },
  on: { label: "On", tone: "ready" },
  idle: { label: "Idle", tone: "idle" },
  programmed: { label: "Ready", tone: "ready" },
  waiting_to_start: { label: "Scheduled", tone: "accent" },
  in_use: { label: "Running", tone: "running" },
  pause: { label: "Paused", tone: "warn" },
  program_ended: { label: "Finished", tone: "done" },
  program_interrupted: { label: "Interrupted", tone: "warn" },
  rinse_hold: { label: "Rinse hold", tone: "warn" },
  failure: { label: "Fault", tone: "danger" },
  service: { label: "Service", tone: "warn" },
  not_connected: { label: "Offline", tone: "idle" },
  locked: { label: "Locked", tone: "warn" },
  autocleaning: { label: "Cleaning", tone: "running" },
  unknown: { label: "Unknown", tone: "idle" },
};

const PROGRAM_LABELS = {
  no_program: "No program", normal: "Normal", cottons: "Cottons", cottons_eco: "Cottons Eco",
  cottons_hygiene: "Sanitize", whites: "Extra White", white_items: "Extra White",
  delicates: "Delicates", hand_wash: "Handwash", woollens: "Woolens",
  woollens_handcare: "Woolens / Silks", silks: "Silks", silks_handcare: "Silks",
  shirts: "Dress Shirts", denim: "Darks / Denims", dark_garments: "Darks / Denims",
  dark_jeans: "Darks / Denims", express: "Express", express_20: "Express 20",
  quick_power_wash: "QuickPowerWash", quick_power_dry: "QuickPowerDry",
  outerwear: "Outdoor", outdoor_garments: "Outdoor", proofing: "Proofing",
  drain_spin: "Drain / Spin", rinse: "Rinse", bed_linen: "Bed Linens",
  smoothing: "Smoothing", steam_smoothing: "Steam Smoothing", gentle_smoothing: "Gentle Smoothing",
  warm_air: "Time Dry", cool_air: "Cool Air", automatic: "Automatic",
  automatic_plus: "Automatic Plus", minimum_iron: "Wrinkle-free", clean_machine: "Clean Machine",
  sportswear: "Sportswear", towels: "Towels", pillows: "Pillows",
  downs_duvets: "Downs / Duvets", down_duvets: "Downs / Duvets",
  eco: "Eco", eco_40_60: "Eco 40-60", hygiene: "Hygiene", mobile_start: "MobileStart",
};

const PHASE_LABELS = {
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

const DRYING_STEP_LABELS = {
  extra_dry: "Extra dry", normal_plus: "Normal+", normal: "Normal",
  hand_iron_1: "Hand iron 1", hand_iron_2: "Hand iron 2",
  machine_iron: "Rotary iron", slightly_dry: "Slightly dry", smoothing: "Smoothing",
};

// Fallback fault/info meanings from Miele WXD160 (W1) & TXD160WP (T1) manuals
const FAULT_FALLBACK = {
  10: { code: "F10", title: "Water intake fault", meaning: "Washer is not filling fast enough.", remedy: "Open the supply tap fully and rinse the inlet mesh filter." },
  11: { code: "F11", title: "Drainage fault", meaning: "Washer cannot drain water.", remedy: "Clean the lower-left drain pump filter and check the drain hose." },
  16: { code: "F16", title: "Excessive foam", meaning: "Too much detergent suds detected.", remedy: "Run Rinse/Spin and use less detergent next load." },
  20: { code: "F20", title: "Heating fault", meaning: "Water did not reach target temperature.", remedy: "Power-cycle; contact Miele Service if it repeats." },
  34: { code: "F34", title: "Door lock fault", meaning: "Door did not latch securely.", remedy: "Close the door firmly and restart." },
  35: { code: "F35", title: "Door unlock fault", meaning: "Door latch failed to release.", remedy: "Power off for 2 min or use the emergency release inside the drain flap." },
  50: { code: "F50", title: "Drive motor fault", meaning: "Drum motor stalled or overloaded.", remedy: "Reduce load size and power-cycle for 5 min." },
  53: { code: "F53", title: "Speed sensor fault", meaning: "Drum speed feedback lost.", remedy: "Reduce load size and restart." },
  55: { code: "F55", title: "Max drying time exceeded", meaning: "Dryer hit its safety time cap.", remedy: "Clean the door lint filters and lower plinth filter, and check room airflow." },
  66: { code: "F66", title: "Clean airways / plinth filter", meaning: "Airflow is restricted inside the heat-pump dryer.", remedy: "Clean the door lint filters, rinse the lower-left plinth foam filter thoroughly, and gently vacuum the heat exchanger." },
  92: { code: "F92", title: "Hygiene maintenance due", meaning: "High-temperature maintenance wash recommended.", remedy: "Run Clean Machine or Sanitize empty." },
  131: { code: "F131", title: "Dispenser module fault", meaning: "External dispenser communication error.", remedy: "Power-cycle; contact Miele Service if persistent." },
  138: { code: "F138", title: "Waterproof leak protection", meaning: "Water detected in the base tray.", remedy: "Shut off water supply immediately and inspect before restarting." },
  220: { code: "F220", title: "System fault", meaning: "Internal electronic fault.", remedy: "Unplug for 5 min and restart." },
};

const WASHER_DIAL_ANGLES = {
  normal: -26, cottons: -26, delicates: -52, cottons_hygiene: -78, hygiene: -78,
  hand_wash: -104, woollens: -104, silks: -104, shirts: -130, denim: -154, dark_garments: -154,
  mobile_start: 26, express: 52, express_20: 52, white_items: 78, whites: 78,
  outerwear: 104, outdoor_garments: 104, proofing: 130, drain_spin: 154, rinse: 154,
};

const DRYER_DIAL_ANGLES = {
  normal: -26, cottons: -26, delicates: -52, bed_linen: -78,
  woollens_handcare: -104, woollens: -104, silks_handcare: -104, shirts: -130, denim: -154,
  mobile_start: 26, smoothing: 52, steam_smoothing: 52, gentle_smoothing: 52,
  express: 78, outerwear: 104, proofing: 130, warm_air: 154, cool_air: 154,
};

const WASHER_ROLES = {
  status: [["sensor", "status"], ["sensor", ""]],
  running: [["binary_sensor", "running"]],
  program: [["select", "programme"], ["select", "program"], ["sensor", "program_id"], ["sensor", "program"]],
  programSelect: [["select", "programme"], ["select", "program"]],
  phase: [["sensor", "program_phase"]],
  remaining: [["sensor", "remaining"], ["sensor", "remaining_time"]],
  elapsed: [["sensor", "elapsed"], ["sensor", "elapsed_time"]],
  progress: [["sensor", "progress"]],
  finishTime: [["sensor", "finish_time"], ["sensor", "finish"]],
  startIn: [["sensor", "start_in"]],
  targetTemp: [["sensor", "target_temperature"]],
  spinSpeed: [["sensor", "spin_speed"]],
  door: [["binary_sensor", "door"]],
  mobileStart: [["binary_sensor", "mobile_start"]],
  remoteControl: [["sensor", "remote_control"], ["binary_sensor", "remote_control"]],
  failure: [["binary_sensor", "failure"], ["binary_sensor", "problem"]],
  notification: [["binary_sensor", "notification"], ["binary_sensor", "notification_active"]],
  notificationMessage: [["sensor", "active_notification"], ["sensor", "notification"], ["sensor", "notification_message"]],
  smartGrid: [["binary_sensor", "smart_grid"]],
  power: [["switch", "power"]],
  wake: [["button", "wake"]],
  start: [["button", "start"]],
  stop: [["button", "stop_remote"], ["button", "stop"]],
  pushStatus: [["sensor", "push_status"]],
  wifiSignal: [["sensor", "wifi_signal"]],
  hours: [["sensor", "hours_of_operation"]],
  lastCycle: [["sensor", "last_cycle"]],
  acknowledge: [["button", "acknowledge_notification"]],
  waterTemp: [["sensor", "water_temperature"]],
  waterLevel: [["sensor", "water_level"]],
  energy: [["sensor", "energy_consumption"], ["sensor", "lifetime_energy_consumption"]],
  water: [["sensor", "water_consumption"], ["sensor", "lifetime_water_consumption"]],
  twindos1: [["sensor", "twindos_compartment_1_fill_level"], ["sensor", "twindos_1_level"]],
  twindos2: [["sensor", "twindos_compartment_2_fill_level"], ["sensor", "twindos_2_level"]],
  twindos1Empty: [["binary_sensor", "twindos_compartment_1_empty"]],
  twindos2Empty: [["binary_sensor", "twindos_compartment_2_empty"]],
  wash2dry: [["sensor", "wash2dry_state"]],
};

const DRYER_ROLES = {
  ...WASHER_ROLES,
  dryingStep: [["select", "drying_step"], ["sensor", "drying_step"]],
  dryingStepSelect: [["select", "drying_step"]],
  dryCare40: [["switch", "drycare_40"]],
};

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fire = (node, type, detail) => node.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
const isKnown = (s) => Boolean(s && s.state !== undefined && s.state !== null && s.state !== "" && s.state !== "unknown" && s.state !== "unavailable");

function humanizeSlug(val, dict) {
  if (val == null) return "";
  const s = String(val).trim();
  if (!s || s === "unknown" || s === "unavailable" || s === "none") return "";
  if (dict && dict[s] !== undefined) return dict[s];
  return s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function detectDarkTheme(hass) {
  if (typeof hass?.themes?.darkMode === "boolean") return hass.themes.darkMode;
  try { return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true; } catch { return true; }
}

function formatMinutesClock(mins) {
  const n = Math.round(Number(mins));
  if (!Number.isFinite(n) || n < 0) return null;
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}

function formatMinutesText(mins) {
  const n = Math.round(Number(mins));
  if (!Number.isFinite(n) || n < 0) return null;
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60), m = n % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

function formatClockTime(isoStr) {
  if (!isoStr || isoStr === "unknown" || isoStr === "unavailable") return null;
  const d = new Date(isoStr);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

const slugifyPrefix = (raw) => String(raw || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

function autoDiscoverDevices(hass) {
  const result = { washer: null, dryer: null };
  for (const [devId, dev] of Object.entries(hass?.devices || {})) {
    const mfg = String(dev?.manufacturer || "").toLowerCase();
    const model = `${dev?.model || ""} ${dev?.model_id || ""} ${dev?.name || ""}`.toLowerCase();
    if (!mfg.includes("miele") && !model.includes("wxd") && !model.includes("txd")) continue;
    if ((model.includes("wash") || /\bw[a-z]{2}\d/i.test(model)) && !result.washer) result.washer = devId;
    if ((model.includes("dry") || /\bt[a-z]{2}\d/i.test(model)) && !result.dryer) result.dryer = devId;
  }
  return result;
}

function resolveMachineEntities(hass, appliance, opts = {}) {
  const states = hass?.states || {}, reg = hass?.entities || {};
  const roleMap = appliance === "dryer" ? DRYER_ROLES : WASHER_ROLES;
  let deviceId = opts.device_id || "";
  let prefix = slugifyPrefix(opts.prefix || "");

  if (!deviceId && opts.entity && reg[opts.entity]?.device_id) deviceId = reg[opts.entity].device_id;
  if (!deviceId && !prefix) deviceId = autoDiscoverDevices(hass)[appliance] || "";

  let pool = deviceId ? Object.keys(reg).filter((eid) => reg[eid]?.device_id === deviceId) : [];
  if (!pool.length) {
    const candidates = prefix ? [prefix] : appliance === "dryer" ? ["laundry_room_dryer", "dryer"] : ["laundry_room_washer", "washer"];
    for (const p of candidates) {
      const matched = Object.keys(states).filter((eid) => {
        const obj = eid.split(".")[1] || "";
        return obj === p || obj.startsWith(`${p}_`);
      });
      if (matched.length) { pool = matched; prefix = p; break; }
    }
  }

  const resolved = { _deviceId: deviceId || null, _device: deviceId ? hass?.devices?.[deviceId] || null : null };
  for (const [role, pairs] of Object.entries(roleMap)) {
    let found = null;
    for (const [dom, suffix] of pairs) {
      const hit = pool.find((eid) => {
        if (!eid.startsWith(`${dom}.`)) return false;
        const obj = eid.slice(dom.length + 1);
        return !suffix ? (obj === prefix || obj === appliance || obj.endsWith(`_${appliance}`)) : (obj.endsWith(`_${suffix}`) || obj === suffix);
      });
      if (hit && states[hit]) { found = hit; break; }
    }
    resolved[role] = found;
  }
  if (opts.entity && states[opts.entity] && !resolved.status) resolved.status = opts.entity;
  return resolved;
}

function resolveAlert(st, rawStatus) {
  const msgObj = st("notificationMessage");
  const attrs = msgObj?.attributes || {};
  const failureFlag = st("failure")?.state === "on" || rawStatus === "failure";
  const noticeFlag = st("notification")?.state === "on";

  if (isKnown(msgObj) && msgObj.state !== "none") {
    const errIds = Array.isArray(attrs.error_ids) ? attrs.error_ids : [];
    const infoIds = Array.isArray(attrs.ids) ? attrs.ids : [];
    if (attrs.title || attrs.code) {
      return {
        severity: attrs.severity || (errIds.length || failureFlag ? "fault" : "info"),
        code: attrs.code || (errIds.length ? `F${errIds[0]}` : infoIds.length ? `Info ${infoIds[0]}` : "Alert"),
        title: attrs.title || humanizeSlug(msgObj.state),
        meaning: attrs.meaning || "",
        remedy: attrs.remedy || "",
        entity: msgObj.entity_id,
      };
    }
    if (errIds.length) {
      const fb = FAULT_FALLBACK[errIds[0]];
      return {
        severity: "fault",
        code: fb?.code || `F${errIds[0]}`,
        title: fb?.title || `Fault F${errIds[0]}`,
        meaning: fb?.meaning || `Appliance reported fault code F${errIds[0]}.`,
        remedy: fb?.remedy || "Check the machine display and consult your Miele manual.",
        entity: msgObj.entity_id,
      };
    }
    return {
      severity: failureFlag ? "fault" : "info",
      code: infoIds.length ? `Info ${infoIds[0]}` : "Notice",
      title: humanizeSlug(msgObj.state),
      meaning: "",
      remedy: "Check the appliance display for details.",
      entity: msgObj.entity_id,
    };
  }
  if (failureFlag) {
    return {
      severity: "fault",
      code: "FAULT",
      title: "Fault active",
      meaning: "Appliance reported a fault condition.",
      remedy: "Check the front display for the F-code and consult your Miele manual.",
      entity: st("failure")?.entity_id || "",
    };
  }
  if (noticeFlag) {
    return {
      severity: "info",
      code: "INFO",
      title: "Attention needed",
      meaning: "Appliance has an active maintenance or info notice.",
      remedy: "Check filters, plinth filter, water tap, or front panel prompt.",
      entity: st("notification")?.entity_id || "",
    };
  }
  return null;
}

function getMachineSnapshot(hass, appliance, opts = {}) {
  const ents = resolveMachineEntities(hass, appliance, opts);
  const states = hass?.states || {};
  const st = (role) => (ents[role] ? states[ents[role]] : null);

  const statusObj = st("status");
  const rawStatus = statusObj ? String(statusObj.state).toLowerCase() : "unknown";
  const statusInfo = STATUS_META[rawStatus] || STATUS_META.unknown;

  const isRunning = rawStatus === "in_use" || st("running")?.state === "on";
  const isPaused = rawStatus === "pause" || rawStatus === "rinse_hold";
  const isFinished = rawStatus === "program_ended";
  const isWaiting = rawStatus === "waiting_to_start";
  const isOff = rawStatus === "off" || rawStatus === "not_connected";

  const progSelectObj = st("programSelect");
  const progObj = st("program");
  const rawProgram = isKnown(progObj) ? progObj.state : isKnown(progSelectObj) ? progSelectObj.state : "";
  const programLabel = humanizeSlug(rawProgram, PROGRAM_LABELS);

  const rawPhase = isKnown(st("phase")) ? st("phase").state : "";
  const phaseLabel = humanizeSlug(rawPhase, PHASE_LABELS);

  const rawRem = isKnown(st("remaining")) ? Number(st("remaining").state) : NaN;
  const remMin = Number.isFinite(rawRem) && rawRem >= 0 && rawRem < 1440 ? rawRem : null;
  const rawElap = isKnown(st("elapsed")) ? Number(st("elapsed").state) : NaN;
  const elapsedMin = Number.isFinite(rawElap) && rawElap >= 0 && rawElap < 1440 ? rawElap : null;
  const rawProg = isKnown(st("progress")) ? Number(st("progress").state) : NaN;
  let progressPct = Number.isFinite(rawProg) && rawProg >= 0 && rawProg <= 100 ? Math.round(rawProg) : null;
  if (progressPct == null && remMin != null && elapsedMin != null && remMin + elapsedMin > 0) {
    progressPct = Math.round((elapsedMin / (remMin + elapsedMin)) * 100);
  }
  if (isFinished) progressPct = 100;

  const finishClock = isKnown(st("finishTime")) ? formatClockTime(st("finishTime").state) : null;
  const startInMin = isKnown(st("startIn")) ? Number(st("startIn").state) : null;

  const tempObj = st("targetTemp");
  const rawTemp = isKnown(tempObj) ? Number(tempObj.state) : NaN;
  const tempUnit = tempObj?.attributes?.unit_of_measurement || "°F";
  const tempValid = Number.isFinite(rawTemp) && (tempUnit.includes("C") ? rawTemp >= 0 && rawTemp <= 110 : rawTemp >= 32 && rawTemp <= 230);
  const tempText = tempValid ? `${Math.round(rawTemp)}${tempUnit}` : null;

  const rawSpin = isKnown(st("spinSpeed")) ? Number(st("spinSpeed").state) : NaN;
  const spinRpm = Number.isFinite(rawSpin) && rawSpin > 0 && rawSpin <= 2400 ? Math.round(rawSpin) : null;
  const spinText = spinRpm ? `${spinRpm} rpm` : null;

  const rawDryStep = isKnown(st("dryingStep")) ? st("dryingStep").state : "";
  const dryStepLabel = rawDryStep ? humanizeSlug(rawDryStep, DRYING_STEP_LABELS) : null;

  const doorObj = st("door");
  const doorKnown = isKnown(doorObj);
  const doorOpen = doorObj?.state === "on";
  const doorAsleep = Boolean(doorObj?.attributes?.mainboard_asleep);
  const mobileStart = st("mobileStart")?.state === "on";
  const alert = resolveAlert(st, rawStatus);
  const failure = alert?.severity === "fault";
  const canAck = Boolean(ents.acknowledge && st("acknowledge") && st("acknowledge").state !== "unavailable");

  const lastCycleObj = st("lastCycle");
  let lastCycleSummary = null;
  if (isKnown(lastCycleObj)) {
    const lcAttrs = lastCycleObj.attributes || {};
    const lcProg = humanizeSlug(lastCycleObj.state, PROGRAM_LABELS);
    const lcDur = Number.isFinite(Number(lcAttrs.duration_min)) && Number(lcAttrs.duration_min) > 0 ? `${Math.round(Number(lcAttrs.duration_min))} min` : null;
    const lcFin = lcAttrs.finished_at ? formatClockTime(lcAttrs.finished_at) : null;
    const parts = [lcProg, lcDur, lcFin ? `ended ${lcFin}` : null].filter(Boolean);
    if (parts.length) lastCycleSummary = `Last: ${parts.join(" · ")}`;
  }

  const waterTempObj = st("waterTemp");
  const rawWaterTemp = isKnown(waterTempObj) ? Number(waterTempObj.state) : NaN;
  const waterTempText = Number.isFinite(rawWaterTemp) ? `Water ${Math.round(rawWaterTemp)}${waterTempObj?.attributes?.unit_of_measurement || "°F"}` : null;
  const waterLevelObj = st("waterLevel");
  const rawWaterLevel = isKnown(waterLevelObj) ? Number(waterLevelObj.state) : NaN;
  const waterLevelText = Number.isFinite(rawWaterLevel) && rawWaterLevel > 0 ? `Level ${Math.round(rawWaterLevel)} ${waterLevelObj?.attributes?.unit_of_measurement || "mm"}` : null;
  const powerObj = st("power");
  const powerOn = powerObj ? powerObj.state === "on" : !isOff;

  const pushState = isKnown(st("pushStatus")) ? st("pushStatus").state : null;
  const wifiSignal = isKnown(st("wifiSignal")) ? Math.round(Number(st("wifiSignal").state)) : null;
  const hours = isKnown(st("hours")) ? Math.round(Number(st("hours").state)) : null;

  const rawEnergy = isKnown(st("energy")) ? Number(st("energy").state) : NaN;
  const energyText = Number.isFinite(rawEnergy) && rawEnergy >= 0 && rawEnergy < 100000 ? `${rawEnergy.toFixed(1)} ${st("energy").attributes?.unit_of_measurement || "kWh"}` : null;
  const rawWater = isKnown(st("water")) ? Number(st("water").state) : NaN;
  const waterText = Number.isFinite(rawWater) && rawWater >= 0 && rawWater < 1000000 ? `${rawWater.toFixed(1)} ${st("water").attributes?.unit_of_measurement || "gal"}` : null;
  const wash2dry = isKnown(st("wash2dry")) ? humanizeSlug(st("wash2dry").state) : null;

  const rawTw1 = isKnown(st("twindos1")) ? Number(st("twindos1").state) : NaN;
  const rawTw2 = isKnown(st("twindos2")) ? Number(st("twindos2").state) : NaN;
  const tw1 = Number.isFinite(rawTw1) && rawTw1 >= 0 && rawTw1 <= 100 ? Math.round(rawTw1) : null;
  const tw2 = Number.isFinite(rawTw2) && rawTw2 >= 0 && rawTw2 <= 100 ? Math.round(rawTw2) : null;
  const tw1Empty = st("twindos1Empty")?.state === "on";
  const tw2Empty = st("twindos2Empty")?.state === "on";

  const dialMap = appliance === "dryer" ? DRYER_DIAL_ANGLES : WASHER_DIAL_ANGLES;
  let dialAngle = 0;
  if (rawProgram && dialMap[rawProgram] !== undefined) dialAngle = dialMap[rawProgram];
  else if (mobileStart) dialAngle = 26;
  else if (!isOff) dialAngle = -26;

  // Front-panel DirectSensor digital readout
  let screenText = "--:--";
  if (alert?.severity === "fault") {
    screenText = /^F\d+$/i.test(alert.code || "") ? alert.code.toUpperCase() : "ERR";
  } else if (isFinished) {
    screenText = "END";
  } else if (remMin != null && (isRunning || isPaused || isWaiting || rawStatus === "programmed")) {
    screenText = formatMinutesClock(remMin) || "--:--";
  } else if (startInMin != null && isWaiting) {
    screenText = formatMinutesClock(startInMin) || "--:--";
  } else if (alert?.severity === "info") {
    screenText = "INFO";
  } else if (!isOff) {
    screenText = "0:00";
  }

  let motion = "idle";
  let spinDur = "0.55s";
  let spinSheen = 0;
  if (isRunning) {
    if (appliance === "washer") {
      if (rawPhase === "spin" || rawPhase === "thermo_spin") {
        if (rawSpin === 0) motion = "idle";
        else {
          motion = "spin";
          const rpm = spinRpm || 1200;
          spinDur = `${Math.max(0.32, Math.min(1.85, 620 / rpm)).toFixed(2)}s`;
          spinSheen = Number(Math.max(0.14, Math.min(0.55, (rpm - 200) / 2600)).toFixed(2));
        }
      } else {
        motion = "wash";
        spinDur = rawPhase === "soak" ? "6.4s" : rawPhase === "drain" ? "5.2s" : rawPhase === "rinse" || rawPhase === "rinses" ? "3.2s" : "4.2s";
      }
    } else {
      motion = rawPhase.includes("cool") ? "cool" : "dry";
    }
  } else if (isPaused) motion = "paused";
  else if (isFinished) motion = "done";

  const dev = ents._device;
  return {
    appliance, ents,
    title: opts.name || (appliance === "dryer" ? "Dryer" : "Washer"),
    modelId: dev?.model_id || (appliance === "dryer" ? "TXD160WP" : "WXD160"),
    seriesLabel: appliance === "dryer" ? "T1 Excellence" : "W1 Excellence",
    rawStatus,
    statusLabel: failure ? "Fault" : statusInfo.label,
    statusTone: failure ? "danger" : statusInfo.tone,
    isRunning, isPaused, isFinished, isWaiting, isOff,
    rawProgram, programLabel,
    programOptions: progSelectObj?.attributes?.options || [],
    rawPhase, phaseLabel, remMin, elapsedMin, progressPct, finishClock, startInMin,
    tempText, spinRpm, spinText, rawDryStep, dryStepLabel,
    dryStepOptions: st("dryingStepSelect")?.attributes?.options || [],
    dryCare40: st("dryCare40") ? st("dryCare40").state === "on" : null,
    doorKnown, doorOpen, doorAsleep, mobileStart, alert, failure, canAck,
    lastCycleSummary, waterTempText, waterLevelText, powerOn,
    pushState, wifiSignal, hours, energyText, waterText, wash2dry,
    tw1, tw2, tw1Empty, tw2Empty, dialAngle, screenText, motion, spinDur, spinSheen,
  };
}

const HONEYCOMB_DOTS = (() => {
  const pts = [];
  for (const ring of [{ r: 16, n: 6 }, { r: 27, n: 12 }, { r: 37, n: 16 }]) {
    for (let i = 0; i < ring.n; i++) {
      const a = (i / ring.n) * Math.PI * 2;
      pts.push(`<circle cx="${(100 + Math.cos(a) * ring.r).toFixed(1)}" cy="${(128 + Math.sin(a) * ring.r).toFixed(1)}" r="1.45" fill="rgba(255,255,255,0.22)"/>`);
    }
  }
  return pts.join("");
})();

const DRYER_LOUVERS = Array.from({ length: 9 }, (_, i) =>
  `<rect x="108" y="${(212 + i * 5.2).toFixed(1)}" width="66" height="2.3" rx="1.15" fill="var(--ml-louver)"/>`
).join("");

function renderWasherSvg(uid, snap) {
  const isLit = !snap.isOff || Boolean(snap.alert);
  const startGlow = snap.mobileStart || snap.rawStatus === "programmed" || snap.isRunning;
  const screenColor = snap.alert?.severity === "fault" ? "#f87171" : snap.alert?.severity === "info" ? "#fbbf24" : snap.isFinished ? "#34d399" : isLit ? "#f8fafc" : "rgba(148,163,184,0.32)";
  return `<svg class="ml-svg" viewBox="5 3 190 262" aria-hidden="true">
<defs>
<linearGradient id="${uid}-wb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--ml-chassis-hi)"/><stop offset="55%" stop-color="var(--ml-chassis-mid)"/><stop offset="100%" stop-color="var(--ml-chassis-lo)"/></linearGradient>
<linearGradient id="${uid}-wr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--ml-ring-hi)"/><stop offset="50%" stop-color="var(--ml-ring-mid)"/><stop offset="100%" stop-color="var(--ml-ring-lo)"/></linearGradient>
<radialGradient id="${uid}-wd" cx="46%" cy="42%" r="58%"><stop offset="0%" stop-color="#8b95a5"/><stop offset="38%" stop-color="#4e5868"/><stop offset="72%" stop-color="#28303d"/><stop offset="100%" stop-color="#131820"/></radialGradient>
<linearGradient id="${uid}-wg" x1="0.15" y1="0.05" x2="0.85" y2="0.95"><stop offset="0%" stop-color="rgba(255,255,255,0.26)"/><stop offset="32%" stop-color="rgba(255,255,255,0.04)"/><stop offset="100%" stop-color="rgba(0,0,0,0.24)"/></linearGradient>
<clipPath id="${uid}-wp"><circle cx="100" cy="128" r="46"/></clipPath>
</defs>
<circle class="ml-aura ml-aura-wash" cx="100" cy="128" r="76"/>
<rect x="6" y="4" width="188" height="260" rx="8" fill="url(#${uid}-wb)" stroke="var(--ml-chassis-rim)" stroke-width="1.2"/>
<line x1="12" y1="5.5" x2="188" y2="5.5" stroke="rgba(255,255,255,0.6)" stroke-width="1"/>
<path d="M6 58 L38 58 Q50 58 60 51 Q76 41 100 41 L194 41" fill="none" stroke="var(--ml-seam)" stroke-width="1.15"/>
<line x1="69" y1="4.5" x2="69" y2="46.5" stroke="var(--ml-seam)" stroke-width="1"/>
<text x="16" y="18.5" font-family="Georgia,'Times New Roman',serif" font-size="10.2" font-weight="700" letter-spacing="0.4" fill="var(--ml-brand)">Miele</text>
<text x="16" y="29" font-family="system-ui,-apple-system,sans-serif" font-size="5.6" font-weight="600" letter-spacing="0.2" fill="var(--ml-brand-sub)">W1 Excellence</text>
<rect x="17" y="37" width="38" height="12.5" rx="6.25" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.9"/>
<rect x="20" y="39.5" width="32" height="7.5" rx="3.75" fill="var(--ml-recess-in)"/>
<rect x="74" y="9" width="56" height="27" rx="2.5" fill="#0d1117" stroke="rgba(255,255,255,0.12)" stroke-width="0.8"/>
<g fill="${isLit ? "rgba(226,232,240,0.45)" : "rgba(148,163,184,0.16)"}">
<rect x="78" y="13" width="8" height="1.5" rx="0.7"/>
<rect x="78" y="17.5" width="10" height="1.5" rx="0.7" fill="${isLit ? "#ffffff" : "rgba(148,163,184,0.16)"}"/>
<rect x="78" y="22" width="7" height="1.5" rx="0.7"/>
<rect x="78" y="26.5" width="9" height="1.5" rx="0.7"/>
<rect x="78" y="31" width="6" height="1.5" rx="0.7"/>
</g>
<text class="ml-screen-text" x="125" y="21.5" text-anchor="end" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" font-weight="700" letter-spacing="0.5" fill="${screenColor}">${esc(snap.screenText)}</text>
<rect class="ml-start-led" x="111" y="29" width="14" height="3.2" rx="1.6" fill="${startGlow ? "#22c55e" : "rgba(34,197,94,0.22)"}"/>
<g stroke="var(--ml-dial-tick)" stroke-width="0.75" opacity="0.75">
<line x1="143" y1="14" x2="152" y2="17"/><line x1="141" y1="20" x2="150" y2="21"/><line x1="141" y1="26" x2="150" y2="25"/><line x1="143" y1="32" x2="152" y2="29"/>
<line x1="176" y1="17" x2="185" y2="14"/><line x1="178" y1="21" x2="187" y2="20"/><line x1="178" y1="25" x2="187" y2="26"/><line x1="176" y1="29" x2="185" y2="32"/>
</g>
<circle cx="164" cy="23" r="10.5" fill="var(--ml-ring-lo)" opacity="0.55"/>
<g class="ml-dial" style="transform-origin:164px 23px;transform:rotate(${snap.dialAngle}deg)">
<circle cx="164" cy="23" r="9.4" fill="url(#${uid}-wr)" stroke="var(--ml-seam)" stroke-width="0.8"/>
<line x1="164" y1="14.2" x2="164" y2="19.5" stroke="#e87722" stroke-width="2.1" stroke-linecap="round"/>
</g>
<circle cx="100" cy="128" r="74" fill="var(--ml-recess)" opacity="0.55"/>
<circle cx="100" cy="128" r="69" fill="#1a202a" stroke="var(--ml-seam)" stroke-width="1.1" class="ml-cavity"/>
<circle cx="100" cy="128" r="61" fill="#252d3b" stroke="rgba(255,255,255,0.08)" stroke-width="1.1" class="ml-cavity"/>
<rect x="155" y="121" width="5" height="14" rx="2" fill="#94a3b8" opacity="0.75" class="ml-cavity"/>
<circle cx="100" cy="128" r="49" fill="#181e27" stroke="rgba(0,0,0,0.35)" stroke-width="1.4"/>
<g clip-path="url(#${uid}-wp)">
<circle cx="100" cy="128" r="46" fill="url(#${uid}-wd)"/>
<g class="ml-drum" style="transform-origin:100px 128px;">
${HONEYCOMB_DOTS}
<path d="M100 84 L105 112 L95 112 Z" fill="rgba(226,232,240,0.22)"/>
<path d="M62 150 L87 135 L92 143 Z" fill="rgba(226,232,240,0.20)"/>
<path d="M138 150 L108 143 L113 135 Z" fill="rgba(226,232,240,0.20)"/>
<circle cx="100" cy="128" r="10.5" fill="#7a8494" stroke="rgba(255,255,255,0.32)" stroke-width="1"/>
<circle cx="100" cy="128" r="5.5" fill="#434c5b"/>
</g>
<circle class="ml-spin-sheen" cx="100" cy="128" r="34" fill="none" stroke="rgba(226,232,240,0.85)" stroke-width="7" stroke-dasharray="26 18 14 22" style="transform-origin:100px 128px;"/>
<g class="ml-water">
<path class="ml-wave" d="M44 146 Q72 138 100 146 T156 146 L156 178 L44 178 Z" fill="rgba(56,189,248,0.34)"/>
<path class="ml-wave w2" d="M44 150 Q74 157 104 149 T164 150 L164 178 L44 178 Z" fill="rgba(186,230,253,0.22)"/>
</g>
</g>
<ellipse class="ml-cavity" cx="72" cy="130" rx="22" ry="58" fill="rgba(0,0,0,0.28)"/>
<g class="ml-door-leaf ml-door-left">
<path class="ml-door-edge" fill-rule="evenodd" d="M108 57 A71 71 0 1 0 108 199 A71 71 0 1 0 108 57 Z M108 82 A46 46 0 1 1 108 174 A46 46 0 1 1 108 82 Z" fill="var(--ml-ring-lo)" stroke="var(--ml-seam)" stroke-width="0.9"/>
<path class="ml-door-ring" fill-rule="evenodd" d="M100 57 A71 71 0 1 0 100 199 A71 71 0 1 0 100 57 Z M100 82 A46 46 0 1 1 100 174 A46 46 0 1 1 100 82 Z" fill="url(#${uid}-wr)" stroke="var(--ml-seam)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="54" fill="none" stroke="var(--ml-seam)" stroke-width="1" opacity="0.7"/>
<circle cx="100" cy="128" r="46" fill="url(#${uid}-wg)" stroke="rgba(0,0,0,0.28)" stroke-width="1.2"/>
<path d="M68 104 A39 39 0 0 1 124 96" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="3.2" stroke-linecap="round"/>
<path d="M 129 63.5 A 70.5 70.5 0 0 1 151.5 79.5" fill="none" stroke="#e87722" stroke-width="3.4" stroke-linecap="round"/>
</g>
<rect x="15" y="206" width="58" height="48" rx="4" fill="url(#${uid}-wb)" stroke="var(--ml-seam)" stroke-width="1.1"/>
<circle cx="44" cy="218" r="4.5" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.8"/>
</svg>`;
}

function renderDryerSvg(uid, snap) {
  const isLit = !snap.isOff || Boolean(snap.alert);
  const startGlow = snap.mobileStart || snap.rawStatus === "programmed" || snap.isRunning;
  const screenColor = snap.alert?.severity === "fault" ? "#f87171" : snap.alert?.severity === "info" ? "#fbbf24" : snap.isFinished ? "#34d399" : isLit ? "#f8fafc" : "rgba(148,163,184,0.32)";
  return `<svg class="ml-svg" viewBox="5 3 190 262" aria-hidden="true">
<defs>
<linearGradient id="${uid}-db" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="var(--ml-chassis-hi)"/><stop offset="55%" stop-color="var(--ml-chassis-mid)"/><stop offset="100%" stop-color="var(--ml-chassis-lo)"/></linearGradient>
<linearGradient id="${uid}-dd" x1="0.15" y1="0.08" x2="0.85" y2="0.95"><stop offset="0%" stop-color="var(--ml-ring-hi)"/><stop offset="55%" stop-color="var(--ml-ring-mid)"/><stop offset="100%" stop-color="var(--ml-ring-lo)"/></linearGradient>
<radialGradient id="${uid}-dc" cx="50%" cy="45%" r="58%"><stop offset="0%" stop-color="#7c8798"/><stop offset="45%" stop-color="#414b5c"/><stop offset="80%" stop-color="#222936"/><stop offset="100%" stop-color="#11161f"/></radialGradient>
</defs>
<circle class="ml-aura ml-aura-dry" cx="100" cy="128" r="76"/>
<rect x="6" y="4" width="188" height="260" rx="8" fill="url(#${uid}-db)" stroke="var(--ml-chassis-rim)" stroke-width="1.2"/>
<line x1="12" y1="5.5" x2="188" y2="5.5" stroke="rgba(255,255,255,0.6)" stroke-width="1"/>
<path d="M6 58 L38 58 Q50 58 60 51 Q76 41 100 41 L194 41" fill="none" stroke="var(--ml-seam)" stroke-width="1.15"/>
<line x1="69" y1="4.5" x2="69" y2="46.5" stroke="var(--ml-seam)" stroke-width="1"/>
<text x="16" y="18.5" font-family="Georgia,'Times New Roman',serif" font-size="10.2" font-weight="700" letter-spacing="0.4" fill="var(--ml-brand)">Miele</text>
<text x="16" y="29" font-family="system-ui,-apple-system,sans-serif" font-size="5.6" font-weight="600" letter-spacing="0.2" fill="var(--ml-brand-sub)">T1 Excellence</text>
<rect x="17" y="37" width="38" height="12.5" rx="6.25" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.9"/>
<rect x="20" y="39.5" width="32" height="7.5" rx="3.75" fill="var(--ml-recess-in)"/>
<rect x="74" y="9" width="56" height="27" rx="2.5" fill="#0d1117" stroke="rgba(255,255,255,0.12)" stroke-width="0.8"/>
<g fill="${isLit ? "rgba(226,232,240,0.45)" : "rgba(148,163,184,0.16)"}">
<rect x="78" y="13.5" width="9" height="1.5" rx="0.7"/>
<rect x="78" y="19" width="11" height="1.5" rx="0.7" fill="${isLit ? "#ffffff" : "rgba(148,163,184,0.16)"}"/>
<rect x="78" y="24.5" width="8" height="1.5" rx="0.7"/>
<rect x="78" y="30" width="10" height="1.5" rx="0.7"/>
</g>
<circle cx="94" cy="13" r="1.5" fill="${snap.isRunning ? "#fbbf24" : isLit ? "rgba(226,232,240,0.45)" : "rgba(148,163,184,0.16)"}"/>
<text class="ml-screen-text" x="125" y="21.5" text-anchor="end" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="10.5" font-weight="700" letter-spacing="0.5" fill="${screenColor}">${esc(snap.screenText)}</text>
<rect class="ml-start-led" x="111" y="29" width="14" height="3.2" rx="1.6" fill="${startGlow ? "#22c55e" : "rgba(34,197,94,0.22)"}"/>
<g stroke="var(--ml-dial-tick)" stroke-width="0.75" opacity="0.75">
<line x1="143" y1="14" x2="152" y2="17"/><line x1="141" y1="20" x2="150" y2="21"/><line x1="141" y1="26" x2="150" y2="25"/><line x1="143" y1="32" x2="152" y2="29"/>
<line x1="176" y1="17" x2="185" y2="14"/><line x1="178" y1="21" x2="187" y2="20"/><line x1="178" y1="25" x2="187" y2="26"/><line x1="176" y1="29" x2="185" y2="32"/>
</g>
<circle cx="164" cy="23" r="10.5" fill="var(--ml-ring-lo)" opacity="0.55"/>
<g class="ml-dial" style="transform-origin:164px 23px;transform:rotate(${snap.dialAngle}deg)">
<circle cx="164" cy="23" r="9.4" fill="url(#${uid}-dd)" stroke="var(--ml-seam)" stroke-width="0.8"/>
<line x1="164" y1="14.2" x2="164" y2="19.5" stroke="#e87722" stroke-width="2.1" stroke-linecap="round"/>
</g>
<circle cx="100" cy="128" r="74" fill="var(--ml-recess)" opacity="0.55"/>
<g class="ml-cavity">
<circle cx="100" cy="128" r="69" fill="#1a202a" stroke="var(--ml-seam)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="61" fill="#262f3d" stroke="rgba(255,255,255,0.08)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="53" fill="url(#${uid}-dc)" stroke="rgba(0,0,0,0.48)" stroke-width="1.4"/>
<path d="M74 174 Q100 186 126 174 L122 183 Q100 192 78 183 Z" fill="#475569" stroke="rgba(255,255,255,0.16)" stroke-width="0.8"/>
<rect x="40" y="121" width="5" height="14" rx="2" fill="#94a3b8" opacity="0.75"/>
<ellipse class="ml-open-shadow" cx="124" cy="134" rx="28" ry="62" fill="rgba(0,0,0,0.34)"/>
</g>
<g class="ml-door-leaf ml-door-right">
<circle class="ml-door-edge" cx="92" cy="128" r="71" fill="var(--ml-ring-lo)" stroke="var(--ml-seam)" stroke-width="1"/>
<circle class="ml-door-ring" cx="100" cy="128" r="71" fill="url(#${uid}-dd)" stroke="var(--ml-seam)" stroke-width="1.2"/>
<circle cx="100" cy="128" r="59.5" fill="none" stroke="var(--ml-seam)" stroke-width="0.9" opacity="0.65"/>
<circle class="ml-dry-pulse" cx="100" cy="128" r="65" fill="none" stroke="#e87722" stroke-width="1.6"/>
<path d="M 48.5 79.5 A 70.5 70.5 0 0 1 71 63.5" fill="none" stroke="#e87722" stroke-width="3.4" stroke-linecap="round"/>
</g>
<rect x="14" y="206" width="84" height="50" rx="3.5" fill="url(#${uid}-db)" stroke="var(--ml-seam)" stroke-width="1.05"/>
<circle cx="88" cy="231" r="4.3" fill="var(--ml-recess)" stroke="var(--ml-seam)" stroke-width="0.7"/>
<rect x="100" y="206" width="84" height="50" rx="3.5" fill="url(#${uid}-db)" stroke="var(--ml-seam)" stroke-width="1.05"/>
<g class="ml-louver-group">${DRYER_LOUVERS}</g>
<g class="ml-heat-waves" fill="none" stroke="#e87722" stroke-width="1.8" stroke-linecap="round">
<path class="ml-heat" d="M122 250 Q119 239 124 228 T122 210"/>
<path class="ml-heat h2" d="M141 250 Q138 239 143 228 T141 210"/>
<path class="ml-heat h3" d="M160 250 Q157 239 162 228 T160 210"/>
</g>
</svg>`;
}

const SHARED_STYLES = `
:host{display:block;container-type:inline-size;--ml-accent:#e87722;--ml-wash:#38bdf8;--ml-dry:#f59e0b;--ml-done:#10b981;--ml-danger:#ef4444;--ml-warn:#f59e0b;--ml-surface:color-mix(in srgb,var(--primary-text-color) 4.5%,transparent);--ml-surface-hover:color-mix(in srgb,var(--primary-text-color) 9%,transparent);--ml-border:color-mix(in srgb,var(--primary-text-color) 11%,transparent);--ml-border-strong:color-mix(in srgb,var(--primary-text-color) 20%,transparent);--ml-radius:var(--ha-card-border-radius,14px);--ml-ease:cubic-bezier(0.16,1,0.3,1);--ml-chassis-hi:#f2f4f7;--ml-chassis-mid:#e4e8ee;--ml-chassis-lo:#cfd5df;--ml-chassis-rim:rgba(255,255,255,0.24);--ml-ring-hi:#ffffff;--ml-ring-mid:#eef1f5;--ml-ring-lo:#d2d8e2;--ml-seam:rgba(15,23,42,0.22);--ml-recess:rgba(15,23,42,0.13);--ml-recess-in:rgba(15,23,42,0.08);--ml-brand:rgba(30,41,59,0.62);--ml-brand-sub:rgba(51,65,85,0.56);--ml-dial-tick:rgba(30,41,59,0.44);--ml-louver:rgba(30,41,59,0.26);}
:host([data-theme="light"]){--ml-wash:#0284c7;--ml-dry:#d97706;--ml-done:#059669;--ml-danger:#dc2626;--ml-surface:color-mix(in srgb,var(--primary-text-color) 3.8%,transparent);--ml-surface-hover:color-mix(in srgb,var(--primary-text-color) 7.5%,transparent);--ml-chassis-hi:#fbfcfd;--ml-chassis-mid:#eff2f6;--ml-chassis-lo:#dde3ec;--ml-chassis-rim:rgba(15,23,42,0.16);}
*{box-sizing:border-box;}
ha-card{overflow:hidden;border-radius:var(--ml-radius);color:var(--primary-text-color);font-family:var(--ha-font-family-body,system-ui,-apple-system,sans-serif);}
ha-card[data-layout="stacked"]{max-width:840px;margin:0 auto;}
.ml-pair-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px 18px 11px;border-bottom:1px solid var(--ml-border);min-width:0;}
.ml-pair-title-wrap{display:flex;align-items:baseline;gap:8px;min-width:0;}
.ml-pair-title{margin:0;font-size:1.04rem;font-weight:600;letter-spacing:-0.015em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ml-pair-sub{font-size:0.78rem;color:var(--secondary-text-color);white-space:nowrap;}
.ml-head-badges{display:flex;align-items:center;gap:8px;flex-shrink:0;}
.ml-leak-pill{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:999px;font-size:0.75rem;font-weight:500;border:1px solid var(--ml-border);background:var(--ml-surface);color:var(--secondary-text-color);cursor:pointer;transition:background 180ms var(--ml-ease);}
.ml-leak-pill:hover{background:var(--ml-surface-hover);}
.ml-leak-pill .dot{width:7px;height:7px;border-radius:50%;background:var(--ml-done);}
.ml-leak-pill[data-wet="true"]{background:color-mix(in srgb,var(--ml-danger) 16%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 48%,transparent);color:var(--ml-danger);font-weight:600;}
.ml-leak-pill[data-wet="true"] .dot{background:var(--ml-danger);animation:ml-pulse 1.2s ease-in-out infinite;}

/* Pair body: stacked vs side-by-side */
.ml-pair-body{display:grid;grid-template-columns:minmax(0,1fr);}
@container (min-width:760px){
.ml-pair-body[data-layout="side_by_side"]{grid-template-columns:repeat(2,minmax(0,1fr));}
.ml-pair-body[data-layout="side_by_side"] .ml-unit+.ml-unit{border-top:none;border-left:1px solid var(--ml-border);}
}

/* Flush stacked tower layout: zero gap between Dryer and Washer on >=480px */
.ml-stacked-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:0;}
.ml-stacked-grid .ml-unit-divider{height:1px;background:var(--ml-border);margin:0 18px;}
.ml-tower-col{display:none;}
.ml-stack-kit-inline{display:none;}
@container (min-width:480px){
.ml-stacked-grid{grid-template-columns:154px minmax(0,1fr);column-gap:22px;padding:16px 18px;align-items:stretch;}
.ml-stacked-grid .ml-unit{display:contents;}
.ml-stacked-grid .ml-unit .ml-visual{display:none;}
.ml-tower-col{display:flex;flex-direction:column;align-items:center;justify-content:center;width:154px;gap:0;grid-column:1;grid-row:1 / span 3;align-self:center;filter:drop-shadow(0 8px 18px rgba(0,0,0,0.22));}
.ml-tower-slot{width:100%;display:block;cursor:pointer;line-height:0;}
.ml-tower-slot .ml-svg{filter:none;}
.ml-tower-kit{width:96%;height:7px;background:linear-gradient(180deg,#525d6d 0%,#94a3b8 45%,#334155 100%);border-radius:1.5px;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 rgba(255,255,255,0.35),0 1px 2px rgba(0,0,0,0.35);position:relative;z-index:2;}
.ml-tower-kit::after{content:"";width:32px;height:2px;border-radius:2px;background:rgba(15,23,42,0.55);}
.ml-stacked-grid .ml-info{grid-column:2;padding:6px 0;justify-content:center;}
.ml-stacked-grid .ml-info[data-slot="top"]{grid-row:1;padding-bottom:14px;}
.ml-stacked-grid .ml-unit-divider{grid-column:2;grid-row:2;margin:0;align-self:center;}
.ml-stacked-grid .ml-info[data-slot="bottom"]{grid-row:3;padding-top:14px;}
}

/* Individual appliance unit (standalone, side-by-side, or phone stacked) */
.ml-unit{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;padding:16px 18px;min-width:0;position:relative;}
@container (min-width:470px){
.ml-unit:not(.ml-stacked-unit){grid-template-columns:152px minmax(0,1fr);gap:20px;align-items:center;}
}
@container (min-width:760px){
.ml-pair-body[data-layout="side_by_side"] .ml-unit{grid-template-columns:132px minmax(0,1fr);gap:14px;}
}
.ml-visual{display:flex;align-items:center;justify-content:center;width:100%;max-width:152px;margin:0 auto;cursor:pointer;border-radius:8px;transition:transform 200ms var(--ml-ease);}
.ml-visual:hover{transform:translateY(-1px);}
.ml-visual:focus-visible,.ml-tower-slot:focus-visible{outline:2px solid var(--ml-accent);outline-offset:3px;border-radius:8px;}
.ml-svg{width:100%;height:auto;display:block;filter:drop-shadow(0 6px 14px rgba(0,0,0,0.18));}
.ml-custom-img{width:100%;aspect-ratio:190/262;border-radius:8px;display:block;object-fit:contain;}
.ml-custom-img[data-fit="cover"]{object-fit:cover;}

/* Live SVG state physics (driven by data-motion / data-door on either .ml-unit or .ml-tower-slot) */
.ml-aura{opacity:0;transition:opacity 400ms ease;}
.ml-aura-wash{fill:color-mix(in srgb,var(--ml-wash) 22%,transparent);filter:blur(12px);}
.ml-aura-dry{fill:color-mix(in srgb,var(--ml-dry) 22%,transparent);filter:blur(12px);}
.ml-water,.ml-heat-waves,.ml-dry-pulse,.ml-cavity,.ml-door-edge,.ml-spin-sheen{opacity:0;transition:opacity 300ms ease;}
.ml-dial{transition:transform 420ms var(--ml-ease);}
.ml-door-leaf{transition:transform 420ms var(--ml-ease);transform-box:view-box;}
.ml-door-left{transform-origin:29px 128px;}
.ml-door-right{transform-origin:171px 128px;}
[data-door="open"] .ml-cavity,[data-door="open"] .ml-door-edge{opacity:1;}
[data-door="open"] .ml-door-left{transform:scaleX(0.54);}
[data-door="open"] .ml-door-right{transform:scaleX(0.54);}
[data-motion="wash"] .ml-aura-wash{opacity:0.9;}
[data-motion="wash"] .ml-drum{animation:ml-tumble var(--ml-spin-dur,4.2s) ease-in-out infinite;}
[data-motion="wash"] .ml-water{opacity:1;}
[data-motion="wash"] .ml-wave{animation:ml-slosh 2.8s ease-in-out infinite;}
[data-motion="wash"] .ml-wave.w2{animation:ml-slosh 3.4s ease-in-out infinite reverse;}
[data-motion="spin"] .ml-aura-wash{opacity:1;}
[data-motion="spin"] .ml-drum{animation:ml-spin var(--ml-spin-dur,0.55s) linear infinite;}
[data-motion="spin"] .ml-spin-sheen{opacity:var(--ml-spin-sheen,0.3);animation:ml-spin calc(var(--ml-spin-dur,0.55s) * 0.72) linear infinite;}
[data-motion="dry"] .ml-aura-dry{opacity:0.9;}
[data-motion="dry"] .ml-dry-pulse{opacity:0.45;animation:ml-breathe 2.6s ease-in-out infinite;}
[data-motion="dry"] .ml-heat-waves{opacity:0.72;}
[data-motion="dry"] .ml-heat{animation:ml-rise 2.2s ease-in-out infinite;}
[data-motion="dry"] .ml-heat.h2{animation-delay:0.55s;}
[data-motion="dry"] .ml-heat.h3{animation-delay:1.1s;}
[data-motion="cool"] .ml-aura-wash{opacity:0.55;}
@keyframes ml-tumble{0%{transform:rotate(0deg)}45%{transform:rotate(220deg)}55%{transform:rotate(220deg)}95%,100%{transform:rotate(360deg)}}
@keyframes ml-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@keyframes ml-slosh{0%,100%{transform:translateX(-4px)}50%{transform:translateX(5px)}}
@keyframes ml-breathe{0%,100%{opacity:0.18}50%{opacity:0.58}}
@keyframes ml-rise{0%{transform:translateY(4px);opacity:0.15}50%{transform:translateY(-2px);opacity:0.85}100%{transform:translateY(-7px);opacity:0.1}}
@keyframes ml-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.3);opacity:0.55}}
@media (prefers-reduced-motion:reduce){.ml-drum,.ml-spin-sheen,.ml-wave,.ml-dry-pulse,.ml-heat,.ml-leak-pill .dot{animation:none!important;}.ml-door-leaf,.ml-dial{transition:none!important;}}

/* Info & telemetry column */
.ml-info{display:flex;flex-direction:column;gap:10px;min-width:0;}
.ml-top-row{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;min-width:0;flex-wrap:wrap;}
.ml-name-block{min-width:0;display:flex;flex-direction:column;gap:2px;flex:1 1 175px;}
.ml-name{font-size:1.05rem;font-weight:600;letter-spacing:-0.015em;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ml-series{font-size:0.76rem;color:var(--secondary-text-color);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ml-top-badges{display:inline-flex;align-items:center;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;}
.ml-door-pill,.ml-alert-pill{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 10px;border-radius:999px;font-size:0.75rem;font-weight:500;line-height:1;white-space:nowrap;border:1px solid var(--ml-border);background:var(--ml-surface);color:var(--secondary-text-color);cursor:pointer;transition:background 160ms var(--ml-ease),border-color 160ms var(--ml-ease),color 160ms var(--ml-ease);}
.ml-door-pill:hover,.ml-alert-pill:hover{background:var(--ml-surface-hover);}
.ml-door-pill svg,.ml-alert-pill svg{width:13px;height:13px;flex-shrink:0;}
.ml-door-pill[data-open="true"]{background:color-mix(in srgb,var(--ml-warn) 15%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 42%,transparent);color:var(--ml-warn);font-weight:600;}
.ml-alert-pill[data-severity="fault"]{background:color-mix(in srgb,var(--ml-danger) 16%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 48%,transparent);color:var(--ml-danger);font-weight:600;}
.ml-alert-pill[data-severity="info"]{background:color-mix(in srgb,var(--ml-warn) 16%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 45%,transparent);color:var(--ml-warn);font-weight:600;}
.ml-status-badge{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:999px;font-size:0.76rem;font-weight:600;line-height:1;white-space:nowrap;flex-shrink:0;background:var(--ml-surface);color:var(--secondary-text-color);border:1px solid var(--ml-border);}
.ml-status-badge .sdot{width:7px;height:7px;border-radius:50%;background:currentColor;}
.ml-status-badge[data-tone="running"]{background:color-mix(in srgb,var(--ml-unit-accent) 15%,transparent);border-color:color-mix(in srgb,var(--ml-unit-accent) 36%,transparent);color:var(--ml-unit-accent);}
.ml-status-badge[data-tone="done"]{background:color-mix(in srgb,var(--ml-done) 15%,transparent);border-color:color-mix(in srgb,var(--ml-done) 36%,transparent);color:var(--ml-done);}
.ml-status-badge[data-tone="ready"],.ml-status-badge[data-tone="accent"]{background:color-mix(in srgb,var(--ml-accent) 14%,transparent);border-color:color-mix(in srgb,var(--ml-accent) 34%,transparent);color:var(--ml-accent);}
.ml-status-badge[data-tone="warn"]{background:color-mix(in srgb,var(--ml-warn) 15%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 38%,transparent);color:var(--ml-warn);}
.ml-status-badge[data-tone="danger"]{background:color-mix(in srgb,var(--ml-danger) 16%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 44%,transparent);color:var(--ml-danger);}

/* Error / maintenance meaning banner */
.ml-alert-banner{display:flex;flex-direction:column;gap:3px;padding:9px 12px;border-radius:10px;font-size:0.79rem;line-height:1.38;cursor:pointer;border:1px solid var(--ml-border);}
.ml-alert-banner[data-severity="fault"]{background:color-mix(in srgb,var(--ml-danger) 11%,transparent);border-color:color-mix(in srgb,var(--ml-danger) 36%,transparent);}
.ml-alert-banner[data-severity="info"]{background:color-mix(in srgb,var(--ml-warn) 11%,transparent);border-color:color-mix(in srgb,var(--ml-warn) 36%,transparent);}
.ml-alert-head{display:flex;align-items:baseline;gap:6px;font-weight:600;}
.ml-alert-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:0.76rem;font-weight:700;padding:1px 6px;border-radius:5px;background:color-mix(in srgb,currentColor 16%,transparent);}
.ml-alert-banner[data-severity="fault"] .ml-alert-head{color:var(--ml-danger);}
.ml-alert-banner[data-severity="info"] .ml-alert-head{color:var(--ml-warn);}
.ml-alert-desc{color:var(--primary-text-color);opacity:0.92;}
.ml-alert-remedy{color:var(--secondary-text-color);font-size:0.76rem;}

.ml-cycle{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:10px;background:var(--ml-surface);border:1px solid var(--ml-border);min-width:0;}
.ml-cycle-main{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0;}
.ml-program-line{font-size:0.93rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.ml-phase-inline{font-weight:400;color:var(--secondary-text-color);}
.ml-time-big{font-size:0.96rem;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;}
.ml-cycle-sub{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:0.77rem;color:var(--secondary-text-color);font-variant-numeric:tabular-nums;}
.ml-progress-track{height:5px;border-radius:999px;background:color-mix(in srgb,var(--primary-text-color) 12%,transparent);overflow:hidden;}
.ml-progress-fill{height:100%;border-radius:999px;background:var(--ml-unit-accent);transition:width 450ms var(--ml-ease);}
.ml-chips{display:flex;flex-wrap:wrap;gap:6px;}
.ml-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;font-size:0.74rem;font-weight:500;font-variant-numeric:tabular-nums;background:var(--ml-surface);border:1px solid var(--ml-border);color:var(--secondary-text-color);}
.ml-chip[data-warn="true"]{color:var(--ml-warn);border-color:color-mix(in srgb,var(--ml-warn) 38%,transparent);}
.ml-chip[data-ok="true"]{color:var(--ml-done);border-color:color-mix(in srgb,var(--ml-done) 35%,transparent);}
.ml-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;}
.ml-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 13px;border-radius:999px;border:1px solid var(--ml-border-strong);background:var(--ml-surface);color:var(--primary-text-color);font:inherit;font-size:0.82rem;font-weight:600;cursor:pointer;transition:background 160ms var(--ml-ease),transform 120ms var(--ml-ease),opacity 160ms ease;}
.ml-btn:hover:not(:disabled){background:var(--ml-surface-hover);}
.ml-btn:active:not(:disabled){transform:scale(0.98);}
.ml-btn:disabled{opacity:0.42;cursor:not-allowed;}
.ml-btn-primary{background:var(--ml-unit-accent);border-color:transparent;color:#ffffff;}
.ml-btn-primary:hover:not(:disabled){filter:brightness(1.08);background:var(--ml-unit-accent);}
.ml-btn-primary:disabled{background:var(--ml-surface);border-color:var(--ml-border);color:var(--secondary-text-color);opacity:0.55;}
.ml-btn-danger{color:var(--ml-danger);border-color:color-mix(in srgb,var(--ml-danger) 40%,transparent);}
.ml-btn-active{background:color-mix(in srgb,var(--ml-accent) 16%,transparent);border-color:color-mix(in srgb,var(--ml-accent) 44%,transparent);color:var(--ml-accent);}
.ml-select{min-height:36px;max-width:100%;padding:0 28px 0 12px;border-radius:999px;border:1px solid var(--ml-border-strong);background-color:var(--ml-surface);color:var(--primary-text-color);font:inherit;font-size:0.82rem;font-weight:500;cursor:pointer;appearance:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 14px) 15px,calc(100% - 9px) 15px;background-size:5px 5px,5px 5px;background-repeat:no-repeat;}
.ml-select:focus-visible,.ml-btn:focus-visible{outline:2px solid var(--ml-accent);outline-offset:2px;}
.ml-foot{display:flex;flex-wrap:wrap;align-items:center;gap:10px;font-size:0.72rem;color:var(--secondary-text-color);opacity:0.84;font-variant-numeric:tabular-nums;}
.ml-lan-dot{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--ml-done);margin-right:4px;vertical-align:middle;}
ha-card[data-stack-pos="top"]{border-bottom-left-radius:4px;border-bottom-right-radius:4px;}
ha-card[data-stack-pos="bottom"]{border-top-left-radius:4px;border-top-right-radius:4px;}
`;

function renderMachineSvg(uid, snap, opts = {}) {
  return opts.custom_image
    ? `<img class="ml-custom-img" src="${esc(opts.custom_image)}" data-fit="${esc(opts.image_fit || "contain")}" alt="${esc(snap.title)}"/>`
    : snap.appliance === "dryer" ? renderDryerSvg(uid, snap) : renderWasherSvg(uid, snap);
}

function renderUnitInfoMarkup(snap, opts = {}, slot = "") {
  const accent = snap.appliance === "dryer" ? "var(--ml-dry)" : "var(--ml-wash)";
  const cycleMain = snap.programLabel || (snap.isOff ? "Standby" : "No program selected");
  const phaseHtml = snap.phaseLabel && snap.phaseLabel.toLowerCase() !== cycleMain.toLowerCase() && !snap.isOff
    ? `<span class="ml-phase-inline"> · ${esc(snap.phaseLabel)}</span>` : "";

  let timeBig = "";
  if (snap.isFinished) timeBig = "Done";
  else if (snap.remMin != null && (snap.isRunning || snap.isPaused || snap.isWaiting || snap.rawStatus === "programmed")) timeBig = formatMinutesText(snap.remMin) || "";
  else if (snap.startInMin != null && snap.isWaiting) timeBig = `In ${formatMinutesText(snap.startInMin)}`;

  const subLeft = snap.finishClock && (snap.isRunning || snap.isWaiting)
    ? `Finishes at ${snap.finishClock}`
    : snap.isOff ? (snap.lastCycleSummary || "Local LAN ready")
    : snap.mobileStart ? "MobileStart armed"
    : snap.isFinished ? "Ready to unload"
    : "Turn dial to MobileStart for remote start";
  const subRight = snap.progressPct != null && (snap.isRunning || snap.isPaused || snap.isFinished) ? `${snap.progressPct}%` : "";

  const chips = [];
  if (snap.tempText) chips.push({ text: snap.tempText });
  if (snap.waterTempText && snap.isRunning) chips.push({ text: snap.waterTempText });
  if (snap.waterLevelText && snap.isRunning) chips.push({ text: snap.waterLevelText });
  if (snap.spinText) chips.push({ text: snap.spinText });
  if (snap.dryStepLabel) chips.push({ text: snap.dryStepLabel });
  if (snap.mobileStart) chips.push({ text: "MobileStart", ok: true });
  if (snap.wash2dry) chips.push({ text: `Wash2Dry: ${snap.wash2dry}` });
  if (snap.tw1 != null) chips.push({ text: `TwinDos 1: ${snap.tw1}%`, warn: snap.tw1Empty || snap.tw1 <= 15 });
  if (snap.tw2 != null) chips.push({ text: `TwinDos 2: ${snap.tw2}%`, warn: snap.tw2Empty || snap.tw2 <= 15 });
  if (snap.energyText) chips.push({ text: snap.energyText });
  if (snap.waterText) chips.push({ text: snap.waterText });

  const showPower = Boolean(snap.ents.power || (snap.ents.wake && snap.isOff));
  const powerLabel = snap.ents.power ? (snap.powerOn ? "Power off" : "Wake") : "Wake";
  const canStart = Boolean(snap.ents.start && snap.mobileStart && !snap.isRunning);
  const canStop = Boolean(snap.ents.stop && (snap.isRunning || snap.isPaused || snap.isWaiting));

  const controls = [];
  if (showPower) controls.push(`<button class="ml-btn" data-action="power" data-appliance="${snap.appliance}">${esc(powerLabel)}</button>`);
  if (snap.ents.start) controls.push(`<button class="ml-btn ml-btn-primary" data-action="start" data-appliance="${snap.appliance}" ${canStart ? "" : "disabled"} title="${canStart ? "Start cycle" : "Enable MobileStart on machine to start remotely"}">Start</button>`);
  if (snap.ents.stop) controls.push(`<button class="ml-btn ml-btn-danger" data-action="stop" data-appliance="${snap.appliance}" ${canStop ? "" : "disabled"}>Stop</button>`);
  if (snap.ents.programSelect && snap.programOptions.length) {
    const optsHtml = snap.programOptions.map((opt) => `<option value="${esc(opt)}" ${opt === snap.rawProgram ? "selected" : ""}>${esc(humanizeSlug(opt, PROGRAM_LABELS))}</option>`).join("");
    controls.push(`<select class="ml-select" data-action="select-program" data-appliance="${snap.appliance}" aria-label="${esc(snap.title)} program">${optsHtml}</select>`);
  }
  if (snap.ents.dryingStepSelect && snap.dryStepOptions.length) {
    const optsHtml = snap.dryStepOptions.map((opt) => `<option value="${esc(opt)}" ${opt === snap.rawDryStep ? "selected" : ""}>${esc(humanizeSlug(opt, DRYING_STEP_LABELS))}</option>`).join("");
    controls.push(`<select class="ml-select" data-action="select-drying-step" data-appliance="${snap.appliance}" aria-label="Drying step">${optsHtml}</select>`);
  }
  if (snap.ents.dryCare40) controls.push(`<button class="ml-btn ${snap.dryCare40 ? "ml-btn-active" : ""}" data-action="drycare" data-appliance="${snap.appliance}">DryCare 40</button>`);

  const diagBits = [];
  if (snap.pushState) {
    const pushLabel = snap.pushState.includes("push") || snap.pushState === "subs_ready" ? "LAN push" : "LAN poll";
    diagBits.push(`<span><span class="ml-lan-dot"></span>${pushLabel}</span>`);
  }
  if (snap.wifiSignal != null) diagBits.push(`<span>Wi-Fi ${snap.wifiSignal}%</span>`);
  if (snap.hours != null) diagBits.push(`<span>${snap.hours.toLocaleString()} hrs</span>`);

  const doorIcon = snap.doorOpen
    ? `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13.5h10"/><path d="M4.5 13.5V3.5l5.5-1.2v11.2"/><path d="M10 4h1.8v9.5"/><circle cx="8.2" cy="8.4" r="0.65" fill="currentColor" stroke="none"/></svg>`
    : `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13.5h10"/><rect x="4.5" y="2.5" width="7" height="11" rx="0.8"/><circle cx="9.6" cy="8.2" r="0.7" fill="currentColor" stroke="none"/></svg>`;
  const doorLabel = !snap.doorKnown ? "Asleep" : snap.doorOpen ? "Door open" : "Door closed";
  const doorTitle = !snap.doorKnown
    ? `${snap.title} mainboard is in deep sleep`
    : `${snap.title} door is ${snap.doorOpen ? "open" : "closed"}${snap.doorAsleep ? " (last synced before sleep)" : ""}`;
  const doorPillHtml = snap.ents.door
    ? `<button type="button" class="ml-door-pill" data-open="${snap.doorOpen}" data-asleep="${!snap.doorKnown}" data-action="more-info" data-entity="${esc(snap.ents.door)}" title="${esc(doorTitle)}">${doorIcon}<span>${doorLabel}</span></button>`
    : "";

  const alertIcon = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 14 13H2L8 2.2Z"/><path d="M8 6.3v3.2"/><circle cx="8" cy="11.4" r="0.6" fill="currentColor" stroke="none"/></svg>`;
  const alertPillHtml = snap.alert
    ? `<button type="button" class="ml-alert-pill" data-severity="${esc(snap.alert.severity)}" data-action="more-info" data-entity="${esc(snap.alert.entity || snap.ents.status || "")}" title="${esc(snap.alert.title)}">${alertIcon}<span>${esc(snap.alert.code)}</span></button>`
    : "";

  const ackBtnHtml = snap.canAck
    ? `<button type="button" class="ml-btn" style="min-height:28px;padding:0 10px;font-size:0.74rem;align-self:flex-start;margin-top:4px;" data-action="acknowledge" data-appliance="${snap.appliance}">Acknowledge</button>`
    : "";
  const alertBannerHtml = snap.alert
    ? `<div class="ml-alert-banner" role="button" tabindex="0" data-severity="${esc(snap.alert.severity)}" data-action="more-info" data-entity="${esc(snap.alert.entity || snap.ents.status || "")}">
<div class="ml-alert-head"><span class="ml-alert-code">${esc(snap.alert.code)}</span><span>${esc(snap.alert.title)}</span></div>
${snap.alert.meaning ? `<div class="ml-alert-desc">${esc(snap.alert.meaning)}</div>` : ""}
${snap.alert.remedy ? `<div class="ml-alert-remedy">${esc(snap.alert.remedy)}</div>` : ""}
${ackBtnHtml}
</div>`
    : "";

  return `<div class="ml-info" ${slot ? `data-slot="${slot}"` : ""} style="--ml-unit-accent:${accent};">
<div class="ml-top-row"><div class="ml-name-block"><div class="ml-name">${esc(snap.title)}</div><div class="ml-series">Miele ${esc(snap.modelId)} · ${esc(snap.seriesLabel)}</div></div><div class="ml-top-badges">${alertPillHtml}${doorPillHtml}<div class="ml-status-badge" data-tone="${snap.statusTone}"><span class="sdot"></span><span>${esc(snap.statusLabel)}</span></div></div></div>
${alertBannerHtml}
<div class="ml-cycle"><div class="ml-cycle-main"><div class="ml-program-line">${esc(cycleMain)}${phaseHtml}</div>${timeBig ? `<div class="ml-time-big">${esc(timeBig)}</div>` : ""}</div><div class="ml-cycle-sub"><span>${esc(subLeft)}</span>${subRight ? `<span>${esc(subRight)}</span>` : ""}</div>${snap.progressPct != null && (snap.isRunning || snap.isPaused || snap.isFinished) ? `<div class="ml-progress-track"><div class="ml-progress-fill" style="width:${Math.max(0, Math.min(100, snap.progressPct))}%"></div></div>` : ""}</div>
${chips.length ? `<div class="ml-chips">${chips.map((c) => `<span class="ml-chip" ${c.warn ? 'data-warn="true"' : ""} ${c.ok ? 'data-ok="true"' : ""}>${esc(c.text)}</span>`).join("")}</div>` : ""}
${controls.length ? `<div class="ml-controls">${controls.join("")}</div>` : ""}
${opts.show_diagnostics !== false && diagBits.length ? `<div class="ml-foot">${diagBits.join("")}</div>` : ""}
</div>`;
}

function renderUnitMarkup(uid, snap, opts = {}, extraClass = "", slot = "") {
  const accent = snap.appliance === "dryer" ? "var(--ml-dry)" : "var(--ml-wash)";
  return `<section class="ml-unit ${extraClass}" data-appliance="${snap.appliance}" data-motion="${snap.motion}" data-door="${snap.doorOpen ? "open" : "closed"}" style="--ml-unit-accent:${accent};--ml-spin-dur:${snap.spinDur};--ml-spin-sheen:${snap.spinSheen};">
<div class="ml-visual" role="button" tabindex="0" data-action="more-info" data-entity="${esc(snap.ents.status || "")}" aria-label="Inspect ${esc(snap.title)}">${renderMachineSvg(uid, snap, opts)}</div>
${renderUnitInfoMarkup(snap, opts, slot)}
</section>`;
}

async function handleUnitAction(hass, snap, action, value) {
  if (!hass || !snap) return;
  const e = snap.ents;
  if (action === "power") {
    if (e.power) await hass.callService("switch", snap.powerOn ? "turn_off" : "turn_on", { entity_id: e.power });
    else if (e.wake) await hass.callService("button", "press", { entity_id: e.wake });
  } else if (action === "start" && e.start) await hass.callService("button", "press", { entity_id: e.start });
  else if (action === "stop" && e.stop) await hass.callService("button", "press", { entity_id: e.stop });
  else if (action === "select-program" && e.programSelect && value) await hass.callService("select", "select_option", { entity_id: e.programSelect, option: value });
  else if (action === "select-drying-step" && e.dryingStepSelect && value) await hass.callService("select", "select_option", { entity_id: e.dryingStepSelect, option: value });
  else if (action === "drycare" && e.dryCare40) await hass.callService("switch", "toggle", { entity_id: e.dryCare40 });
  else if (action === "acknowledge" && e.acknowledge) await hass.callService("button", "press", { entity_id: e.acknowledge });
}

class LibereliePairCard extends HTMLElement {
  static getStubConfig() { return { title: "Laundry", layout: "stacked", stack_order: "dryer_top", show_diagnostics: true }; }
  static getConfigElement() { return document.createElement("liberelie-pair-card-editor"); }
  constructor() { super(); this.attachShadow({ mode: "open" }); this._uid = `lbp-${Math.random().toString(36).slice(2, 8)}`; this._config = {}; this._hass = null; this._snaps = {}; this._lastSig = ""; }
  setConfig(config) { this._config = { title: "Laundry", layout: "stacked", stack_order: "dryer_top", show_header: true, show_diagnostics: true, ...(config || {}) }; this._lastSig = ""; this._render(); }
  set hass(hass) { this._hass = hass; this._render(); }
  getCardSize() { return this._config.layout === "side_by_side" ? 5 : 8; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  _render() {
    if (!this._hass) return;
    const dark = detectDarkTheme(this._hass);
    this.setAttribute("data-theme", dark ? "dark" : "light");
    const wSnap = getMachineSnapshot(this._hass, "washer", { name: this._config.washer_name || "Washer", prefix: this._config.washer_prefix, device_id: this._config.washer_device_id, entity: this._config.washer_entity });
    const dSnap = getMachineSnapshot(this._hass, "dryer", { name: this._config.dryer_name || "Dryer", prefix: this._config.dryer_prefix, device_id: this._config.dryer_device_id, entity: this._config.dryer_entity });
    this._snaps = { washer: wSnap, dryer: dSnap };
    const leakEnt = this._config.leak_entity || "";
    const leakObj = leakEnt ? this._hass.states[leakEnt] : null;
    const sig = JSON.stringify([this._config, dark, leakObj?.state || "", wSnap.rawStatus, wSnap.rawProgram, wSnap.rawPhase, wSnap.remMin, wSnap.progressPct, wSnap.doorOpen, wSnap.mobileStart, wSnap.powerOn, wSnap.tempText, wSnap.spinText, wSnap.alert, wSnap.wifiSignal, wSnap.pushState, dSnap.rawStatus, dSnap.rawProgram, dSnap.rawPhase, dSnap.remMin, dSnap.progressPct, dSnap.doorOpen, dSnap.mobileStart, dSnap.powerOn, dSnap.rawDryStep, dSnap.dryCare40, dSnap.alert, dSnap.wifiSignal, dSnap.pushState]);
    if (sig === this._lastSig) return;
    this._lastSig = sig;

    const layout = this._config.layout === "side_by_side" ? "side_by_side" : "stacked";
    const dryerFirst = layout === "stacked" && this._config.stack_order !== "washer_top";
    const first = dryerFirst ? dSnap : wSnap;
    const second = dryerFirst ? wSnap : dSnap;
    const optsFor = (s) => ({ custom_image: s.appliance === "dryer" ? this._config.dryer_image : this._config.washer_image, image_fit: this._config.image_fit || "contain", show_diagnostics: this._config.show_diagnostics });
    const leakWet = leakObj?.state === "on";
    const headHtml = this._config.show_header !== false
      ? `<div class="ml-pair-head"><div class="ml-pair-title-wrap"><h2 class="ml-pair-title">${esc(this._config.title || "Laundry")}</h2><span class="ml-pair-sub">${layout === "stacked" ? "Stacked" : "Side-by-side"}</span></div><div class="ml-head-badges">${isKnown(leakObj) ? `<button class="ml-leak-pill" data-wet="${leakWet}" data-action="more-info" data-entity="${esc(leakEnt)}" title="Laundry Room leak sensor"><span class="dot"></span><span>${leakWet ? "Leak detected" : "Floor dry"}</span></button>` : ""}</div></div>` : "";

    let bodyHtml = "";
    if (layout === "stacked") {
      const fAccent = first.appliance === "dryer" ? "var(--ml-dry)" : "var(--ml-wash)";
      const sAccent = second.appliance === "dryer" ? "var(--ml-dry)" : "var(--ml-wash)";
      bodyHtml = `<div class="ml-stacked-grid">
<div class="ml-tower-col">
  <div class="ml-tower-slot" role="button" tabindex="0" data-action="more-info" data-entity="${esc(first.ents.status || "")}" data-appliance="${first.appliance}" data-motion="${first.motion}" data-door="${first.doorOpen ? "open" : "closed"}" style="--ml-unit-accent:${fAccent};--ml-spin-dur:${first.spinDur};--ml-spin-sheen:${first.spinSheen};" aria-label="Inspect ${esc(first.title)}">${renderMachineSvg(`${this._uid}-t1`, first, optsFor(first))}</div>
  <div class="ml-tower-kit" aria-hidden="true"></div>
  <div class="ml-tower-slot" role="button" tabindex="0" data-action="more-info" data-entity="${esc(second.ents.status || "")}" data-appliance="${second.appliance}" data-motion="${second.motion}" data-door="${second.doorOpen ? "open" : "closed"}" style="--ml-unit-accent:${sAccent};--ml-spin-dur:${second.spinDur};--ml-spin-sheen:${second.spinSheen};" aria-label="Inspect ${esc(second.title)}">${renderMachineSvg(`${this._uid}-t2`, second, optsFor(second))}</div>
</div>
${renderUnitMarkup(`${this._uid}-1`, first, optsFor(first), "ml-stacked-unit", "top")}
<div class="ml-unit-divider" aria-hidden="true"></div>
${renderUnitMarkup(`${this._uid}-2`, second, optsFor(second), "ml-stacked-unit", "bottom")}
</div>`;
    } else {
      bodyHtml = `<div class="ml-pair-body" data-layout="side_by_side">${renderUnitMarkup(`${this._uid}-1`, first, optsFor(first))}${renderUnitMarkup(`${this._uid}-2`, second, optsFor(second))}</div>`;
    }

    this.shadowRoot.innerHTML = `<style>${SHARED_STYLES}</style><ha-card data-layout="${layout}">${headHtml}${bodyHtml}</ha-card>`;
    this._bindEvents();
  }
  _bindEvents() {
    this.shadowRoot.querySelectorAll("[data-action]").forEach((el) => {
      const action = el.getAttribute("data-action");
      if (el.tagName === "SELECT") {
        el.addEventListener("change", (ev) => handleUnitAction(this._hass, this._snaps[el.getAttribute("data-appliance")], action, ev.target.value));
      } else {
        const trigger = () => {
          if (action === "more-info") { const eid = el.getAttribute("data-entity"); if (eid) fire(this, "hass-more-info", { entityId: eid }); return; }
          handleUnitAction(this._hass, this._snaps[el.getAttribute("data-appliance")], action);
        };
        el.addEventListener("click", trigger);
        if (el.getAttribute("role") === "button") el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); trigger(); } });
      }
    });
  }
}

class LiberelieCard extends HTMLElement {
  static getStubConfig() { return { appliance: "washer", name: "Washer", stack_position: "standalone", show_diagnostics: true }; }
  static getConfigElement() { return document.createElement("liberelie-card-editor"); }
  constructor() { super(); this.attachShadow({ mode: "open" }); this._uid = `lbs-${Math.random().toString(36).slice(2, 8)}`; this._config = {}; this._hass = null; this._snap = null; this._lastSig = ""; }
  setConfig(config) { this._config = { appliance: "washer", stack_position: "standalone", show_diagnostics: true, ...(config || {}) }; this._lastSig = ""; this._render(); }
  set hass(hass) { this._hass = hass; this._render(); }
  getCardSize() { return 4; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  _render() {
    if (!this._hass) return;
    const dark = detectDarkTheme(this._hass);
    this.setAttribute("data-theme", dark ? "dark" : "light");
    const appliance = this._config.appliance === "dryer" ? "dryer" : "washer";
    const snap = getMachineSnapshot(this._hass, appliance, { name: this._config.name, prefix: this._config.prefix, device_id: this._config.device_id, entity: this._config.entity });
    this._snap = snap;
    const sig = JSON.stringify([this._config, dark, snap.rawStatus, snap.rawProgram, snap.rawPhase, snap.remMin, snap.progressPct, snap.doorOpen, snap.mobileStart, snap.powerOn, snap.tempText, snap.spinText, snap.rawDryStep, snap.dryCare40, snap.alert, snap.wifiSignal, snap.pushState]);
    if (sig === this._lastSig) return;
    this._lastSig = sig;
    this.shadowRoot.innerHTML = `<style>${SHARED_STYLES}</style><ha-card data-stack-pos="${esc(this._config.stack_position || "standalone")}">${renderUnitMarkup(this._uid, snap, { custom_image: this._config.custom_image, image_fit: this._config.image_fit || "contain", show_diagnostics: this._config.show_diagnostics })}</ha-card>`;
    this.shadowRoot.querySelectorAll("[data-action]").forEach((el) => {
      const action = el.getAttribute("data-action");
      if (el.tagName === "SELECT") el.addEventListener("change", (ev) => handleUnitAction(this._hass, this._snap, action, ev.target.value));
      else {
        const trigger = () => {
          if (action === "more-info") { const eid = el.getAttribute("data-entity"); if (eid) fire(this, "hass-more-info", { entityId: eid }); return; }
          handleUnitAction(this._hass, this._snap, action);
        };
        el.addEventListener("click", trigger);
        if (el.getAttribute("role") === "button") el.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); trigger(); } });
      }
    });
  }
}

const EDITOR_STYLES = `:host{display:block;font-family:var(--ha-font-family-body,system-ui,sans-serif);}.ed-wrap{display:flex;flex-direction:column;gap:12px;padding:4px 0;}.ed-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;}.ed-field{display:flex;flex-direction:column;gap:5px;}.ed-field label{font-size:0.8rem;font-weight:600;color:var(--secondary-text-color);}.ed-field input,.ed-field select{padding:8px 10px;border-radius:8px;border:1px solid var(--divider-color,rgba(127,127,127,0.3));background:var(--card-background-color,transparent);color:var(--primary-text-color);font:inherit;font-size:0.88rem;}.ed-check{display:flex;align-items:center;gap:8px;font-size:0.86rem;cursor:pointer;}.ed-seg{display:grid;grid-template-columns:1fr 1fr;gap:6px;}.ed-seg button{padding:9px 10px;border-radius:8px;border:1px solid var(--divider-color,rgba(127,127,127,0.3));background:transparent;color:var(--primary-text-color);font:inherit;font-size:0.85rem;font-weight:600;cursor:pointer;}.ed-seg button[data-active="true"]{background:color-mix(in srgb,#e87722 18%,transparent);border-color:#e87722;color:#e87722;}`;

class LibereliePairCardEditor extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._config = {}; }
  setConfig(config) { this._config = { layout: "stacked", stack_order: "dryer_top", show_header: true, show_diagnostics: true, ...(config || {}) }; this._render(); }
  _emit(patch) { this._config = { ...this._config, ...patch }; fire(this, "config-changed", { config: this._config }); this._render(); }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `<style>${EDITOR_STYLES}</style><div class="ed-wrap">
<div class="ed-field"><label>Arrangement</label><div class="ed-seg"><button type="button" data-layout="stacked" data-active="${c.layout !== "side_by_side"}">Stacked (tower)</button><button type="button" data-layout="side_by_side" data-active="${c.layout === "side_by_side"}">Side-by-side</button></div></div>
${c.layout !== "side_by_side" ? `<div class="ed-field"><label>Stack order</label><select data-key="stack_order"><option value="dryer_top" ${c.stack_order !== "washer_top" ? "selected" : ""}>Dryer on top · Washer on bottom</option><option value="washer_top" ${c.stack_order === "washer_top" ? "selected" : ""}>Washer on top · Dryer on bottom</option></select></div>` : ""}
<div class="ed-row"><div class="ed-field"><label>Card title</label><input type="text" data-key="title" value="${esc(c.title || "Laundry")}"/></div><div class="ed-field"><label>Leak sensor entity (optional)</label><input type="text" data-key="leak_entity" placeholder="binary_sensor.laundry_leak_sensor_water_leak" value="${esc(c.leak_entity || "")}"/></div></div>
<div class="ed-row"><div class="ed-field"><label>Washer name</label><input type="text" data-key="washer_name" value="${esc(c.washer_name || "Washer")}"/></div><div class="ed-field"><label>Dryer name</label><input type="text" data-key="dryer_name" value="${esc(c.dryer_name || "Dryer")}"/></div></div>
<label class="ed-check"><input type="checkbox" data-key="show_header" ${c.show_header !== false ? "checked" : ""}/><span>Show header &amp; leak badge</span></label>
<label class="ed-check"><input type="checkbox" data-key="show_diagnostics" ${c.show_diagnostics !== false ? "checked" : ""}/><span>Show local LAN, Wi-Fi &amp; runtime footer</span></label>
</div>`;
    this.shadowRoot.querySelectorAll("[data-layout]").forEach((b) => b.addEventListener("click", () => this._emit({ layout: b.getAttribute("data-layout") })));
    this.shadowRoot.querySelectorAll("[data-key]").forEach((el) => el.addEventListener("change", () => this._emit({ [el.getAttribute("data-key")]: el.type === "checkbox" ? el.checked : el.value.trim() })));
  }
}

class LiberelieCardEditor extends HTMLElement {
  constructor() { super(); this.attachShadow({ mode: "open" }); this._config = {}; }
  setConfig(config) { this._config = { appliance: "washer", stack_position: "standalone", show_diagnostics: true, ...(config || {}) }; this._render(); }
  _emit(patch) { this._config = { ...this._config, ...patch }; fire(this, "config-changed", { config: this._config }); this._render(); }
  _render() {
    const c = this._config;
    this.shadowRoot.innerHTML = `<style>${EDITOR_STYLES}</style><div class="ed-wrap">
<div class="ed-row"><div class="ed-field"><label>Appliance</label><select data-key="appliance"><option value="washer" ${c.appliance !== "dryer" ? "selected" : ""}>Washer (W1 Excellence)</option><option value="dryer" ${c.appliance === "dryer" ? "selected" : ""}>Dryer (T1 Excellence)</option></select></div><div class="ed-field"><label>Display name</label><input type="text" data-key="name" value="${esc(c.name || (c.appliance === "dryer" ? "Dryer" : "Washer"))}"/></div></div>
<div class="ed-row"><div class="ed-field"><label>Stack styling</label><select data-key="stack_position"><option value="standalone" ${c.stack_position === "standalone" ? "selected" : ""}>Standalone (side-by-side)</option><option value="top" ${c.stack_position === "top" ? "selected" : ""}>Stacked top</option><option value="bottom" ${c.stack_position === "bottom" ? "selected" : ""}>Stacked bottom</option></select></div><div class="ed-field"><label>Custom image URL (optional)</label><input type="text" data-key="custom_image" placeholder="/local/..." value="${esc(c.custom_image || "")}"/></div></div>
<label class="ed-check"><input type="checkbox" data-key="show_diagnostics" ${c.show_diagnostics !== false ? "checked" : ""}/><span>Show local LAN, Wi-Fi &amp; runtime footer</span></label>
</div>`;
    this.shadowRoot.querySelectorAll("[data-key]").forEach((el) => el.addEventListener("change", () => this._emit({ [el.getAttribute("data-key")]: el.type === "checkbox" ? el.checked : el.value.trim() })));
  }
}

if (!customElements.get("liberelie-pair-card")) customElements.define("liberelie-pair-card", LibereliePairCard);
if (!customElements.get("liberelie-card")) customElements.define("liberelie-card", LiberelieCard);
if (!customElements.get("liberelie-pair-card-editor")) customElements.define("liberelie-pair-card-editor", LibereliePairCardEditor);
if (!customElements.get("liberelie-card-editor")) customElements.define("liberelie-card-editor", LiberelieCardEditor);

window.customCards = window.customCards || [];
window.customCards.push(
  { type: "liberelie-pair-card", name: "Liberelie Laundry Pair (Lucent)", description: "Flush stacked or side-by-side Miele W1 & T1 Excellence washer and dryer card with live animated artwork and fault diagnostics.", preview: true },
  { type: "liberelie-card", name: "Liberelie Appliance Card (Lucent)", description: "Single Miele W1 Washer or T1 Dryer card with true-to-hardware SVG artwork, door state, and local LAN controls.", preview: true }
);
console.info(`%c LIBERELIE-CARD %c v${CARD_VERSION} `, "background:#e87722;color:#fff;font-weight:700;padding:2px 6px;border-radius:4px 0 0 4px", "background:#1e293b;color:#f8fafc;padding:2px 6px;border-radius:0 4px 4px 0");
