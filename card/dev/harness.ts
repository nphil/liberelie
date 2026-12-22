/** The dev page: the real card in a mini Home Assistant. Query: `state` (see SCENARIOS), `theme`, `width`, `layout`, `text` (percent), `card=single`, `sheet=N`, `fail=1`. `window.__lb` gives scripts the layout checks. */
import "../src/main.ts";
import type { LibereliePairCard } from "../src/card.ts";
import { layoutChecks } from "./checks.ts";
import { FakeHass, SCENARIOS } from "./ha/fake-hass.ts";
import { HaCard, HaIcon, HaSvgIcon } from "./ha/standins.ts";
import { THEME_NAMES, applyTheme, installHaDefaults, isThemeName } from "./ha/theme.ts";

for (const [tag, ctor] of [["ha-svg-icon", HaSvgIcon], ["ha-icon", HaIcon], ["ha-card", HaCard]] as const) if (!customElements.get(tag)) customElements.define(tag, ctor);
const q = new URLSearchParams(location.search);
const get = (key: string, fallback: string) => q.get(key) ?? fallback;
const theme = get("theme", "flat-dark");
installHaDefaults();
applyTheme(isThemeName(theme) ? theme : "flat-dark");
document.documentElement.style.fontSize = `${get("text", "100")}%`;
const frame = document.getElementById("frame")!;
frame.style.width = get("width", "390") === "full" ? "100%" : `${get("width", "390")}px`;
const hass = new FakeHass(get("state", "now"));
if (q.has("fail")) hass.fail = "The machine did not answer. Check that it is switched on.";
const single = get("card", "pair") === "single";
const card = document.createElement(single ? "liberelie-card" : "liberelie-pair-card") as LibereliePairCard;
card.setConfig(single ? { type: "custom:liberelie-card", appliance: "washer" } : { type: "custom:liberelie-pair-card", layout: get("layout", "stacked"), leak_entity: "binary_sensor.leak" });
card.hass = hass;
frame.append(card);
if (q.has("sheet")) setTimeout(() => { card._sheet = Number(q.get("sheet")); }, 100);
document.addEventListener("hass-notification", (e) => console.warn("toast:", (e as CustomEvent).detail.message));
if (q.has("bare")) document.body.classList.add("bare");
else {
  const bar = document.getElementById("bar")!;
  for (const [key, values, current] of [["state", Object.keys(SCENARIOS), get("state", "now")], ["theme", THEME_NAMES, theme], ["width", ["320", "390", "768", "1100", "full"], get("width", "390")], ["layout", ["stacked", "side_by_side"], get("layout", "stacked")]] as const) {
    const select = document.createElement("select");
    for (const v of values) select.add(new Option(v, v, false, v === current));
    select.onchange = () => { q.set(key, select.value); location.search = q.toString(); };
    bar.append(select);
  }
}
(window as unknown as { __lb: unknown }).__lb = { card, hass, checks: () => layoutChecks(card) };
