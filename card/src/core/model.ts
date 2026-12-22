/** What one machine is doing, in words and numbers ready to draw. Pure: Home Assistant's states in, a view out. */
import type { Appliance, MachineSource } from "./config.ts";
import type { Machine, Role } from "./entities.ts";
import { ago, clock, display, duration, parseNumber, parseTime } from "./format.ts";
import type { Hass, HassState } from "./hass.ts";
import { known } from "./hass.ts";
import { DRYER_DIAL, DRYING_STEPS, PHASES, PROGRAMS, WASHER_DIAL, humanize } from "./labels.ts";

export type Phase = "missing" | "offline" | "off" | "idle" | "ready" | "scheduled" | "running" | "paused" | "done";
export type Motion = "still" | "wash" | "spin" | "dry" | "cool";
export type Tone = "neutral" | "live" | "positive" | "warning" | "danger";

export interface Fact { icon: string; text: string; label: string }
export interface Choice { value: string; label: string }
export interface Picker { role: Role; entity: string; label: string; value: string; options: Choice[] }
export interface Alert { fault: boolean; code: string; title: string; meaning: string; remedy: string; entity: string; acknowledge?: string }
export interface Row { label: string; value: string; entity?: string }

export interface MachineView {
  appliance: Appliance;
  name: string;
  model: string;
  image?: string;
  phase: Phase;
  tone: Tone;
  /** The one big thing: "42 min", "Done", "Off". */
  headline: string;
  /** Under it: the program and what is happening. */
  detail: string;
  /** Right of the headline while it runs: "Done at 10:48 PM". */
  aside: string;
  /** One short line of help, only when there is something the person must do at the machine. */
  hint: string;
  percent?: number;
  doorOpen: boolean;
  remoteReady: boolean;
  facts: Fact[];
  alert?: Alert;
  pickers: Picker[];
  can: { wake?: string; turnOff?: string; start?: string; stop?: string };
  dryCare?: { entity: string; on: boolean };
  /** For the header: when it finishes, or since when it is done. */
  finishesAt?: number;
  art: { motion: Motion; doorOpen: boolean; screen: string; screenTone: Tone; lit: boolean; dial: number; startLit: boolean };
  sections: { title: string; rows: Row[] }[];
}

const RUNNING_STATES = new Set(["in_use", "autocleaning"]);
const PAUSED_STATES = new Set(["pause", "rinse_hold", "program_interrupted", "failure"]);
const OFF_STATES = new Set(["off", "locked"]);

function phaseOf(status: HassState | undefined, running: HassState | undefined): Phase {
  if (!status || status.state === "unavailable") return "offline";
  const s = status.state;
  if (s === "not_connected") return "offline";
  if (RUNNING_STATES.has(s) || (s === "unknown" && running?.state === "on")) return "running";
  if (PAUSED_STATES.has(s)) return "paused";
  if (s === "program_ended") return "done";
  if (s === "waiting_to_start") return "scheduled";
  if (s === "programmed") return "ready";
  if (OFF_STATES.has(s) || s === "unknown") return "off";
  return "idle";
}

const inRange = (n: number | undefined, low: number, high: number): number | undefined => (n !== undefined && n >= low && n <= high ? n : undefined);

export function viewOf(hass: Hass, source: MachineSource, machine: Machine, now: number): MachineView {
  const id = (role: Role) => machine.entities[role];
  const at = (role: Role): HassState | undefined => (id(role) ? hass.states[id(role)!] : undefined);
  const value = (role: Role) => { const s = at(role); return known(s) ? s : undefined; };
  const number = (role: Role) => parseNumber(value(role)?.state);
  const locale = hass.locale?.language;
  const name = (role: Role, words: Record<string, string>): string => {
    const s = value(role);
    if (!s || s.state === "no_program" || s.state === "not_running") return "";
    return words[s.state] ?? hass.formatEntityState?.(s) ?? humanize(s.state);
  };
  const withUnit = (role: Role, digits = 0): string | undefined => {
    const n = number(role);
    if (n === undefined) return undefined;
    const unit = String(at(role)?.attributes.unit_of_measurement ?? "");
    return `${n.toLocaleString(locale, { maximumFractionDigits: digits })}${unit.startsWith("°") || unit === "%" ? "" : " "}${unit}`.trim();
  };

  /** The cycle record is in litres; people read it in the unit Home Assistant shows water in. */
  const volume = (litres: number): string => (at("water")?.attributes.unit_of_measurement === "gal" ? `${(litres / 3.785).toFixed(0)} gal` : `${Math.round(litres)} L`);

  const status = at("status");
  const phase: Phase = !id("status") ? "missing" : phaseOf(status, at("running"));
  const working = phase === "running" || phase === "paused";
  const program = name("program", PROGRAMS);
  const step = name("phase", PHASES);
  const remaining = inRange(number("remaining"), 0, 1439);
  const elapsed = inRange(number("elapsed"), 0, 1439);
  const startIn = inRange(number("startIn"), 1, 1439);
  const last = value("lastCycle");
  const lastEnd = parseTime(last?.attributes.finished_at);
  const lastProgram = last ? PROGRAMS[last.state] ?? hass.formatEntityState?.(last) ?? humanize(last.state) : "";
  const doorOpen = at("door")?.state === "on";
  const remoteReady = at("mobileStart")?.state === "on";
  const finishesAt = working || phase === "scheduled" ? parseTime(value("finish")?.state) ?? (phase === "running" && remaining ? now + remaining * 60_000 : undefined) : undefined;

  let percent = working ? inRange(number("progress"), 0, 100) : undefined;
  if (working && percent === undefined && remaining !== undefined && elapsed !== undefined && remaining + elapsed > 0) percent = (elapsed / (remaining + elapsed)) * 100;

  let headline = "";
  let aside = "";
  let detail = "";
  let tone: Tone = "neutral";
  const doing = [program, step && step.toLowerCase() !== program.toLowerCase() ? step.toLowerCase() : ""].filter(Boolean).join(", ");
  switch (phase) {
    case "running":
      tone = "live";
      headline = remaining ? duration(remaining) : step || "Running";
      detail = doing || "Program running";
      aside = finishesAt ? `Done at ${clock(finishesAt, locale)}` : "";
      break;
    case "paused":
      tone = "warning";
      headline = status?.state === "rinse_hold" ? "Rinse hold" : status?.state === "program_interrupted" || status?.state === "failure" ? "Stopped" : "Paused";
      detail = [program, remaining ? `${duration(remaining)} left` : ""].filter(Boolean).join(", ");
      break;
    case "done":
      tone = "positive";
      headline = "Done";
      detail = [program || lastProgram, lastEnd ? `finished ${ago(lastEnd, now, locale)}` : ""].filter(Boolean).join(", ") || "Ready to unload";
      break;
    case "scheduled":
      tone = "live";
      headline = startIn ? `Starts in ${duration(startIn)}` : "Scheduled";
      detail = program;
      aside = finishesAt ? `Done at ${clock(finishesAt, locale)}` : "";
      break;
    case "ready":
      headline = "Ready";
      detail = [program, remaining ? duration(remaining) : ""].filter(Boolean).join(", ");
      break;
    case "idle":
      headline = "On";
      detail = program || "No program chosen";
      break;
    case "off":
      headline = "Off";
      detail = lastProgram ? `Last load: ${lastProgram}${lastEnd ? `, ${ago(lastEnd, now, locale)}` : ""}` : "No load recorded yet";
      break;
    case "offline":
      headline = "Not reachable";
      detail = "Check that it has power and is on your Wi-Fi";
      break;
    default:
      headline = "Not set up";
      detail = `No ${source.appliance} found. Add it in Settings, under Devices.`;
  }

  const facts: Fact[] = [];
  const fact = (icon: string, label: string, text: string | undefined) => { if (text) facts.push({ icon, label, text }); };
  if (working || phase === "ready" || phase === "scheduled" || phase === "done") {
    const degrees = number("temperature");
    if (degrees !== undefined && degrees > 0) fact("mdi:thermometer", "Temperature", withUnit("temperature"));
    if (number("spin")) fact("mdi:rotate-right", "Spin speed", withUnit("spin"));
    if (source.appliance === "dryer") fact("mdi:weather-sunny", "Dryness", name("dryness", DRYING_STEPS));
  }
  if (phase === "done" && lastEnd) {
    const kwh = parseNumber(last?.attributes.energy_kwh);
    const litres = parseNumber(last?.attributes.water_l);
    if (kwh) fact("mdi:flash", "Energy", `${kwh.toLocaleString(locale, { maximumFractionDigits: 1 })} kWh`);
    if (litres) fact("mdi:water", "Water", volume(litres));
  }

  const alert = alertOf(at, id, phase);
  const canSet = !working && remoteReady && (phase === "ready" || phase === "idle");
  const picker = (role: Role, label: string, words: Record<string, string> = {}): Picker | undefined => {
    const s = at(role);
    const options = Array.isArray(s?.attributes.options) ? (s!.attributes.options as string[]) : [];
    if (!s || s.state === "unavailable" || options.length < 2) return undefined;
    return { role, entity: s.entity_id, label, value: s.state, options: options.map((o) => ({ value: o, label: words[o] ?? hass.formatEntityState?.(s, o) ?? humanize(o) })) };
  };
  const pickers = canSet
    ? [picker("programSelect", "Program", PROGRAMS), picker("drynessSelect", "Dryness", DRYING_STEPS), picker("washTemperature", "Temperature"), picker("washSpin", "Spin speed"), picker("washSoil", "Soil level")].filter((p): p is Picker => p !== undefined)
    : [];

  const usable = (role: Role) => (at(role) && at(role)!.state !== "unavailable" ? id(role) : undefined);
  const awake = phase === "idle" || phase === "ready" || phase === "done";
  const can = {
    wake: phase === "off" ? usable("wake") ?? usable("power") : undefined,
    turnOff: awake && at("power")?.state === "on" ? id("power") : undefined,
    start: remoteReady && !doorOpen && (phase === "ready" || phase === "idle" || phase === "paused") ? usable("start") : undefined,
    stop: working || phase === "scheduled" ? usable("stop") : undefined,
  };
  let hint = "";
  if (id("start") && (phase === "ready" || phase === "idle")) hint = doorOpen ? "Close the door to start" : remoteReady ? "" : "Turn the dial to MobileStart to start from here";
  if (phase === "off" && doorOpen === false && at("wake") === undefined && at("power") === undefined) hint = "Switch it on at the machine";

  const code = value("program")?.state ?? "";
  const dials = source.appliance === "dryer" ? DRYER_DIAL : WASHER_DIAL;
  const lit = phase !== "off" && phase !== "offline" && phase !== "missing";
  return {
    appliance: source.appliance,
    name: source.name,
    model: [machine.device?.manufacturer, machine.device?.model_id ?? machine.device?.model].filter(Boolean).join(" "),
    image: source.image,
    phase, tone: alert?.fault ? "danger" : tone, headline, detail, aside, hint, percent, doorOpen, remoteReady, facts, alert, pickers, can,
    dryCare: known(at("dryCare")) ? { entity: id("dryCare")!, on: at("dryCare")!.state === "on" } : undefined,
    finishesAt: phase === "running" ? finishesAt : undefined,
    art: {
      motion: motionOf(source.appliance, phase, value("phase")?.state ?? ""),
      doorOpen,
      lit,
      screen: alert?.fault ? alert.code || "Err" : phase === "done" ? "End" : remaining && (working || phase === "ready") ? display(remaining) : startIn && phase === "scheduled" ? display(startIn) : lit ? "0:00" : "",
      screenTone: alert?.fault ? "danger" : phase === "done" ? "positive" : "neutral",
      dial: lit ? dials[code] ?? (remoteReady ? 26 : -26) : 0,
      startLit: remoteReady || phase === "running" || phase === "ready",
    },
    sections: sectionsOf(),
  };

  function sectionsOf(): MachineView["sections"] {
    const rows = (...list: (Row | undefined)[]) => list.filter((r): r is Row => r !== undefined && r.value !== "");
    const row = (label: string, text: string | undefined, role?: Role): Row | undefined => (text ? { label, value: text, entity: role ? id(role) : undefined } : undefined);
    const minutes = parseNumber(last?.attributes.duration_min);
    const kwh = parseNumber(last?.attributes.energy_kwh);
    const litres = parseNumber(last?.attributes.water_l);
    const push = value("push")?.state;
    return [
      {
        title: "Last load",
        rows: rows(
          row("Program", lastProgram, "lastCycle"),
          row("Finished", lastEnd ? `${ago(lastEnd, now, locale)}, ${clock(lastEnd, locale)}` : undefined, "lastCycle"),
          row("Took", minutes ? duration(minutes) : undefined),
          row("Energy", kwh ? `${kwh.toLocaleString(locale, { maximumFractionDigits: 2 })} kWh` : undefined),
          row("Water", litres ? volume(litres) : undefined),
        ),
      },
      {
        title: "This machine",
        rows: rows(row("Energy used so far", withUnit("energy"), "energy"), row("Water used so far", withUnit("water"), "water"), row("Hours run", withUnit("hours"), "hours")),
      },
      {
        title: "Connection",
        rows: rows(row("Updates", push === undefined ? undefined : push === "polling" ? "Checked every minute" : "Sent by the machine", "push"), row("Wi-Fi signal", withUnit("wifi"), "wifi")),
      },
    ].filter((s) => s.rows.length > 0);
  }
}

function motionOf(appliance: Appliance, phase: Phase, step: string): Motion {
  if (phase !== "running") return "still";
  if (appliance === "dryer") return /cool/.test(step) ? "cool" : "dry";
  return /spin/.test(step) ? "spin" : "wash";
}

/** The machine's own message, if it has one: the code, what it means and what to do, all supplied by the integration. */
function alertOf(at: (role: Role) => HassState | undefined, id: (role: Role) => string | undefined, phase: Phase): Alert | undefined {
  if (phase === "offline" || phase === "missing") return undefined;
  const notice = at("notice");
  const flagged = at("failure")?.state === "on" || at("status")?.state === "failure";
  const acknowledge = at("acknowledge") && at("acknowledge")!.state !== "unavailable" ? id("acknowledge") : undefined;
  if (known(notice) && notice.state !== "none") {
    const a = notice.attributes;
    const say = (key: string) => (typeof a[key] === "string" ? (a[key] as string) : "");
    const fault = flagged || say("severity") === "fault";
    return { fault, code: say("code"), title: say("title") || humanize(notice.state), meaning: say("meaning"), remedy: say("remedy") || "Check the display on the machine.", entity: notice.entity_id, acknowledge };
  }
  if (flagged) return { fault: true, code: "", title: "The machine reports a fault", meaning: "", remedy: "Check the display on the machine for the code.", entity: id("failure") ?? id("status")!, acknowledge };
  if (at("info")?.state === "on") return { fault: false, code: "", title: "The machine has a message", meaning: "", remedy: "Check the display on the machine.", entity: id("info")!, acknowledge };
  return undefined;
}

/** The line beside the title: what matters most right now across the machines. */
export function summaryOf(views: MachineView[], now: number, locale?: string): string {
  const trouble = views.find((v) => v.alert?.fault);
  if (trouble) return `${trouble.name} needs attention`;
  const running = views.filter((v) => v.phase === "running" && v.finishesAt && v.finishesAt > now).sort((a, b) => a.finishesAt! - b.finishesAt!);
  if (running.length > 1) return `All done at ${clock(running[running.length - 1].finishesAt!, locale)}`;
  const done = views.filter((v) => v.phase === "done");
  if (done.length > 1) return "Both loads are done";
  if (done.length === 1) return `${done[0].name} is ready to unload`;
  if (running.length === 1) return `${running[0].name} done at ${clock(running[0].finishesAt!, locale)}`;
  return "";
}
