import assert from "node:assert/strict";
import { test } from "node:test";
import { FakeHass } from "../dev/ha/fake-hass.ts";
import { pairSettings } from "../src/core/config.ts";
import { findMachine } from "../src/core/entities.ts";
import { ago, duration } from "../src/core/format.ts";
import { summaryOf, viewOf } from "../src/core/model.ts";

function views(scene: string, change?: (hass: FakeHass) => void) {
  const hass = new FakeHass(scene);
  change?.(hass);
  const [dryer, washer] = pairSettings({}).machines.map((m) => viewOf(hass, m, findMachine(hass, m), Date.now()));
  return { hass, washer, dryer };
}

test("machines are found by the integration's keys, also after their entities were renamed", () => {
  const hass = new FakeHass("running");
  for (const [id, e] of Object.entries(hass.entities)) {
    if (e!.device_id !== "washer") continue;
    const renamed = id.replace("laundry_room_washer", "basement_thing");
    hass.entities[renamed] = { ...e!, entity_id: renamed };
    hass.states[renamed] = hass.states[id];
    delete hass.entities[id];
    delete hass.states[id];
  }
  const m = pairSettings({}).machines[1];
  assert.equal(viewOf(hass, m, findMachine(hass, m), Date.now()).time, "42 min");
});

test("a dashboard made for card 1.0 still finds its machines by prefix", () => {
  const hass = new FakeHass("running");
  const s = pairSettings({ washer_prefix: "laundry_room_washer", dryer_prefix: "laundry_room_dryer" });
  assert.deepEqual(s.machines.map((m) => findMachine(hass, m).device?.id), ["dryer", "washer"]);
});

test("controls work only when the machine can take them", () => {
  const running = views("running").washer;
  assert.deepEqual([running.stop?.enabled, running.start?.enabled, running.pickers.length], [true, false, 0]);
  const ready = views("ready");
  assert.deepEqual([ready.washer.start?.enabled, ready.washer.stop?.enabled], [true, false]);
  assert.deepEqual(ready.washer.pickers.slice(1).map((p) => p.options.at(-1)), [{ value: "40 °C", label: "104°F" }, { value: "1200 rpm", label: "1200 rpm" }, { value: "2", label: "Soil level 2" }]);
  assert.equal(ready.dryer.start?.enabled, false, "no remote start until the dial is on MobileStart");
  assert.match(ready.dryer.sub, /MobileStart/);
});

test("an open door blocks the start and says so", () => {
  const { washer } = views("ready", (h) => { h.states["binary_sensor.laundry_room_washer_door_open"]!.state = "on"; });
  assert.equal(washer.start?.enabled, false);
  assert.equal(washer.sub, "Close the door to start");
});

test("a machine that cannot be reached shows no numbers and no controls", () => {
  const { washer } = views("offline");
  assert.equal(washer.statusLabel, "Offline");
  assert.deepEqual([washer.percent, washer.time, washer.chips.length, washer.pickers.length, washer.power, washer.start, washer.stop], [undefined, "", 0, 0, undefined, undefined, undefined]);
});

test("a fault shows its code, meaning and remedy, also on the drawn display", () => {
  const { washer } = views("fault");
  assert.equal(washer.statusLabel, "Fault");
  assert.equal(washer.alert?.code, "F11");
  assert.equal(washer.alert?.severity, "fault");
  assert.equal(washer.screenText, "F11");
});

test("progress comes from the times when the machine sends no percentage", () => {
  const { washer } = views("running", (h) => { h.states["sensor.laundry_room_washer_progress"]!.state = "unknown"; });
  assert.equal(Math.round(washer.percent!), 32);
});

test("the header says what matters most", () => {
  const line = (scene: string) => { const { washer, dryer } = views(scene); return summaryOf([dryer, washer], "en-US"); };
  assert.equal(line("fault"), "Washer needs attention");
  assert.match(line("running"), /^Done at /);
  assert.equal(line("now"), "Dryer is done");
  assert.equal(line("offline"), "");
});

test("settings: pictures that are not pictures are dropped", () => {
  const image = (v: string) => pairSettings({ washer_image: v }).machines[1].image;
  assert.equal(image("javascript:alert(1)"), undefined);
  assert.equal(image("/local/washer.png"), "/local/washer.png");
});

test("times read naturally", () => {
  const now = new Date(2026, 11, 21, 9, 0).getTime();
  assert.equal(duration(60), "1 h");
  assert.equal(duration(68), "1 h 8 min");
  assert.equal(ago(now - 30_000, now), "just now");
  assert.equal(ago(now - 12 * 3_600_000, now), "yesterday", "last night is yesterday, not 12 h ago");
});
