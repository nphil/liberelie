/** What one machine is doing, in the words and numbers the card draws. Pure: Home Assistant's states in, a view out. */
import type { Appliance, MachineSource } from "./config.ts";
import type { Machine, Role } from "./entities.ts";
import { ago, clock, display, duration, parseNumber, parseTime } from "./format.ts";
import type { Hass, HassState } from "./hass.ts";
import { known } from "./hass.ts";
import { DRYER_DIAL, DRYING_STEPS, PHASES, PROGRAMS, WASHER_DIAL, humanize } from "./labels.ts";

export type Tone = "idle" | "ready" | "accent" | "running" | "warn" | "done" | "danger";
export type Motion = "idle" | "wash" | "spin" | "dry" | "cool" | "paused" | "done";

export interface Alert { severity: "fault" | "info"; code: string; title: string; meaning: string; remedy: string; entity: string }
export interface Chip { text: string; tone?: "warn" | "ok" }
export interface Picker { role: Role; entity: string; label: string; value: string; options: { value: string; label: string }[] }

export interface MachineView {
  appliance: Appliance;
  title: string;
  series: string;
  image?: string;
  statusLabel: string;
  statusTone: Tone;
  /** Tapping the machine opens this entity. */
  statusEntity?: string;
  rawStatus: string;
  isRunning: boolean;
  isFinished: boolean;
  isOff: boolean;
  offline: boolean;
  mobileStart: boolean;
  door?: { entity: string; label: string; open: boolean; asleep: boolean };
  alert?: Alert;
  acknowledge?: string;
  /** The boxed line: program, what it is doing, the time left, a line of explanation and the progress. */
  program: string;
  phase: string;
  time: string;
  sub: string;
  percent?: number;
  chips: Chip[];
  footer: string[];
  live: boolean;
  power?: { entity: string; label: string; on: boolean };
  start?: { entity: string; enabled: boolean };
  stop?: { entity: string; enabled: boolean };
  pickers: Picker[];
  dryCare?: { entity: string; on: boolean };
  finishesAt?: number;
  // The drawing.
  dialAngle: number;
  screenText: string;
  motion: Motion;
  spinDur: string;
  spinSheen: number;
}

const STATUS: Record<string, [string, Tone]> = {
  off: ["Off", "idle"], on: ["On", "ready"], idle: ["Idle", "idle"], programmed: ["Ready", "ready"], waiting_to_start: ["Scheduled", "accent"], in_use: ["Running", "running"], pause: ["Paused", "warn"],
  program_ended: ["Finished", "done"], program_interrupted: ["Interrupted", "warn"], rinse_hold: ["Rinse hold", "warn"], failure: ["Fault", "danger"], service: ["Service", "warn"],
  not_connected: ["Offline", "idle"], locked: ["Locked", "warn"], autocleaning: ["Cleaning", "running"], unavailable: ["Offline", "idle"], missing: ["Not found", "idle"], unknown: ["Asleep", "idle"],
};

const inRange = (n: number | undefined, low: number, high: number): number | undefined => (n !== undefined && n >= low && n <= high ? n : undefined);

export function viewOf(hass: Hass, source: MachineSource, machine: Machine, now: number): MachineView {
  const id = (role: Role) => machine.entities[role];
  const at = (role: Role): HassState | undefined => (id(role) ? hass.states[id(role)!] : undefined);
  const value = (role: Role) => { const s = at(role); return known(s) ? s : undefined; };
  const number = (role: Role) => parseNumber(value(role)?.state);
  const isOn = (role: Role) => at(role)?.state === "on";
  const usable = (role: Role) => (at(role) && at(role)!.state !== "unavailable" ? id(role) : undefined);
  const locale = hass.locale?.language;
  const words = (s: HassState | undefined, names: Record<string, string>): string => {
    if (!s || s.state === "no_program" || s.state === "not_running") return "";
    return names[s.state] ?? hass.formatEntityState?.(s) ?? humanize(s.state);
  };
  const measure = (role: Role): string | undefined => {
    const n = number(role);
    if (n === undefined) return undefined;
    const unit = String(at(role)?.attributes.unit_of_measurement ?? "");
    return `${Math.round(n).toLocaleString(locale)}${/^(°|%)/.test(unit) ? "" : " "}${unit}`.trim();
  };

  const rawStatus = at("status")?.state.toLowerCase() ?? "missing";
  const offline = ["missing", "unavailable", "not_connected"].includes(rawStatus);
  const isRunning = !offline && (rawStatus === "in_use" || rawStatus === "autocleaning" || (rawStatus === "unknown" && isOn("running")));
  const isPaused = rawStatus === "pause" || rawStatus === "rinse_hold" || rawStatus === "program_interrupted";
  const isFinished = rawStatus === "program_ended";
  const isWaiting = rawStatus === "waiting_to_start";
  const isOff = offline || rawStatus === "off" || rawStatus === "unknown" && !isRunning;
  const mobileStart = !offline && isOn("mobileStart");
  const alert = offline ? undefined : alertOf(at, id, rawStatus);
  const stopped = rawStatus === "failure";

  const rawProgram = value("program")?.state ?? value("programSelect")?.state ?? "";
  const programLabel = isOff ? "" : words(value("program") ?? value("programSelect"), PROGRAMS);
  const rawPhase = value("phase")?.state ?? "";
  const remaining = inRange(number("remaining"), 0, 1439);
  const elapsed = inRange(number("elapsed"), 0, 1439);
  const startIn = inRange(number("startIn"), 1, 1439);
  const finishesAt = isRunning || isWaiting ? parseTime(value("finish")?.state) ?? (isRunning && remaining ? now + remaining * 60_000 : undefined) : undefined;
  let percent: number | undefined;
  if (isFinished) percent = 100;
  else if (isRunning || isPaused || stopped) percent = inRange(number("progress"), 0, 100) ?? (remaining !== undefined && elapsed !== undefined && remaining + elapsed > 0 ? (elapsed / (remaining + elapsed)) * 100 : undefined);

  const last = value("lastCycle");
  const lastEnd = parseTime(last?.attributes.finished_at);
  const lastMinutes = parseNumber(last?.attributes.duration_min);

  let time = "";
  if (isFinished) time = "Done";
  else if (isWaiting && startIn) time = `In ${duration(startIn)}`;
  else if (remaining && (isRunning || isPaused || stopped || rawStatus === "programmed")) time = duration(remaining);

  let sub = "Turn the dial to MobileStart to start from here";
  if (rawStatus === "missing") sub = `Add the ${source.appliance} under Settings, Devices`;
  else if (offline) sub = "Check that it has power and Wi-Fi";
  else if (isOff) sub = last ? `Last: ${[words(last, PROGRAMS), lastMinutes ? duration(lastMinutes) : "", lastEnd ? ago(lastEnd, now, locale) : ""].filter(Boolean).join(", ")}` : "No load recorded yet";
  else if (finishesAt) sub = `Finishes at ${clock(finishesAt, locale)}`;
  else if (isFinished) sub = lastEnd ? `Ready to unload since ${clock(lastEnd, locale)}` : "Ready to unload";
  else if (isPaused || stopped) sub = "Waiting at the machine";
  else if (isRunning) sub = "Program running";
  else if (mobileStart) sub = isOn("door") ? "Close the door to start" : "MobileStart is on";

  const chips: Chip[] = [];
  const chip = (text: string | undefined, tone?: Chip["tone"]) => { if (text) chips.push({ text, tone }); };
  if (!isOff) {
    if (number("temperature")) chip(measure("temperature"));
    if (number("spin")) chip(measure("spin"));
    if (source.appliance === "dryer") chip(words(value("dryness"), DRYING_STEPS));
    if (mobileStart && !isRunning) chip("MobileStart", "ok");
    if (isFinished) {
      const kwh = parseNumber(last?.attributes.energy_kwh);
      const litres = parseNumber(last?.attributes.water_l);
      if (kwh) chip(`${kwh.toLocaleString(locale, { maximumFractionDigits: 1 })} kWh`);
      // The cycle record is in litres; people read it in the unit Home Assistant shows water in.
      if (litres) chip(at("water")?.attributes.unit_of_measurement === "gal" ? `${Math.round(litres / 3.785)} gal` : `${Math.round(litres)} L`);
    }
  }

  // The machine offers its wash temperatures in Celsius; they are shown in the unit of its temperature reading.
  const degrees = (label: string) => (at("temperature")?.attributes.unit_of_measurement === "°F" ? label.replace(/^(\d+) ?°C$/, (_, c) => `${Math.round(Number(c) * 1.8 + 32)}°F`) : label);
  const picker = (role: Role, label: string, names: Record<string, string> = {}, word = (text: string) => text): Picker | undefined => {
    const s = at(role);
    const options = Array.isArray(s?.attributes.options) ? (s!.attributes.options as string[]) : [];
    if (!s || s.state === "unavailable" || options.length < 2) return undefined;
    return { role, entity: s.entity_id, label, value: s.state, options: options.map((o) => ({ value: o, label: word(names[o] ?? hass.formatEntityState?.(s, o) ?? humanize(o)) })) };
  };
  const canChoose = !isRunning && !isPaused && !offline;
  const pickers = canChoose
    ? [
        picker("programSelect", "Program", PROGRAMS),
        picker("drynessSelect", "Dryness", DRYING_STEPS),
        ...(mobileStart ? [picker("washTemperature", "Temperature", {}, degrees), picker("washSpin", "Spin speed"), picker("washSoil", "Soil level", {}, (level) => `Soil level ${level}`)] : []),
      ].filter((p): p is Picker => p !== undefined)
    : [];

  const push = value("push")?.state;
  const lifetime = [measure("energy"), measure("water")].filter(Boolean).map((t) => `${t} total`);
  const doorState = value("door");
  const door = id("door") && !offline ? { entity: id("door")!, open: doorState?.state === "on", asleep: !doorState, label: !doorState ? "Asleep" : doorState.state === "on" ? "Door open" : "Door closed" } : undefined;
  const powerEntity = usable("power") ?? (isOff ? usable("wake") : undefined);
  const powerOn = isOn("power");
  const dials = source.appliance === "dryer" ? DRYER_DIAL : WASHER_DIAL;
  const spinning = rawPhase === "spin" || rawPhase === "thermo_spin";
  const rpm = inRange(number("spin"), 1, 2400) ?? 1200;
  const [statusLabel, statusTone] = alert?.severity === "fault" ? STATUS.failure : isRunning ? STATUS.in_use : STATUS[rawStatus] ?? STATUS.unknown;

  return {
    appliance: source.appliance, title: source.name, image: source.image,
    series: machine.device ? `${machine.device.manufacturer ?? "Miele"} ${machine.device.model_id ?? machine.device.model ?? ""} · ${source.appliance === "dryer" ? "T1" : "W1"} Excellence` : "Miele",
    statusLabel, statusTone, statusEntity: id("status"), rawStatus, isRunning, isFinished, isOff, offline, mobileStart, door, alert,
    acknowledge: alert ? usable("acknowledge") : undefined,
    program: programLabel || (offline ? "Not reachable" : isOff ? "Standby" : "No program selected"),
    phase: isOff ? "" : words(value("phase"), PHASES).replace(new RegExp(`^${programLabel}$`, "i"), ""),
    time, sub, percent, chips,
    live: push !== undefined && push !== "polling",
    footer: offline ? [] : [push === undefined ? "" : push === "polling" ? "LAN poll" : "LAN push", measure("wifi") ? `Wi-Fi ${measure("wifi")}` : "", number("hours") === undefined ? "" : `${Math.round(number("hours")!).toLocaleString(locale)} hrs`, ...lifetime].filter(Boolean),
    power: powerEntity && !offline ? { entity: powerEntity, label: powerOn ? "Power off" : "Wake", on: powerOn } : undefined,
    start: id("start") && !offline ? { entity: id("start")!, enabled: mobileStart && !isRunning && !isOn("door") && !isOff } : undefined,
    stop: id("stop") && !offline ? { entity: id("stop")!, enabled: isRunning || isPaused || isWaiting } : undefined,
    pickers,
    dryCare: known(at("dryCare")) ? { entity: id("dryCare")!, on: isOn("dryCare") } : undefined,
    finishesAt: isRunning ? finishesAt : undefined,
    dialAngle: isOff ? 0 : dials[rawProgram] ?? (mobileStart ? 26 : -26),
    screenText: alert?.severity === "fault" ? (/^F\d+$/i.test(alert.code) ? alert.code.toUpperCase() : "ERR")
      : isFinished ? "END"
      : isWaiting && startIn ? display(startIn)
      : remaining !== undefined && !isOff ? display(remaining)
      : alert ? "INFO"
      : isOff ? "--:--" : "0:00",
    motion: isRunning ? (source.appliance === "dryer" ? (rawPhase.includes("cool") ? "cool" : "dry") : spinning ? "spin" : "wash") : isPaused ? "paused" : isFinished ? "done" : "idle",
    spinDur: spinning ? `${Math.max(0.32, Math.min(1.85, 620 / rpm)).toFixed(2)}s` : { soak: "6.4s", drain: "5.2s", rinse: "3.2s", rinses: "3.2s" }[rawPhase] ?? "4.2s",
    spinSheen: Number(Math.max(0.14, Math.min(0.55, (rpm - 200) / 2600)).toFixed(2)),
  };
}

/** The machine's own message, if it has one: the code, what it means and what to do, all supplied by the integration. */
function alertOf(at: (role: Role) => HassState | undefined, id: (role: Role) => string | undefined, rawStatus: string): Alert | undefined {
  const notice = at("notice");
  const flagged = at("failure")?.state === "on" || rawStatus === "failure";
  if (known(notice) && notice.state !== "none") {
    const say = (key: string) => (typeof notice.attributes[key] === "string" ? (notice.attributes[key] as string) : "");
    const severity = flagged || say("severity") === "fault" ? "fault" : "info";
    return { severity, code: say("code") || (severity === "fault" ? "Fault" : "Info"), title: say("title") || humanize(notice.state), meaning: say("meaning"), remedy: say("remedy") || "Check the display on the machine.", entity: notice.entity_id };
  }
  if (flagged) return { severity: "fault", code: "Fault", title: "The machine reports a fault", meaning: "", remedy: "Check the display on the machine for the code.", entity: id("failure") ?? id("status")! };
  if (at("info")?.state === "on") return { severity: "info", code: "Info", title: "Attention needed", meaning: "", remedy: "Check the filters, the water tap or the message on the machine.", entity: id("info")! };
  return undefined;
}

/** The small line beside the title: what matters most right now across the machines. */
export function summaryOf(views: MachineView[], locale?: string): string {
  const trouble = views.find((v) => v.alert?.severity === "fault");
  if (trouble) return `${trouble.title} needs attention`;
  const done = views.filter((v) => v.isFinished);
  if (done.length > 1) return "Both loads are done";
  if (done.length === 1) return `${done[0].title} is done`;
  const ends = views.flatMap((v) => (v.finishesAt ? [v.finishesAt] : []));
  return ends.length ? `Done at ${clock(Math.max(...ends), locale)}` : "";
}
