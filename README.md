# Liberelie

**Local-only Miele appliances for Home Assistant — native SuperVision LAN push, laundry fault & maintenance decoding, Platinum-grade reliability, and a bundled Lucent Washer & Dryer card.**

<p align="center">
  <img src="custom_components/liberelie/brand/logo@2x.png" alt="Liberelie" width="320" />
</p>

Liberelie is an independent, maintained fork of [`tiehfood/ha-miele-at-lan`](https://github.com/tiehfood/ha-miele-at-lan) focused on Home Assistant Platinum quality-scale practices, rock-solid LAN resiliency on Miele's embedded `EK037`/`EK057` Wi-Fi modules, rich W1/T1 laundry error & maintenance decoding, and a zero-dependency Lucent dashboard card bundled directly with the integration.

---

## Highlights

- **100% Local LAN after one-time pairing** — talks directly to your Miele appliances over AES-256-CBC / HMAC-SHA256 (`MieleH256`) on your home network. Zero cloud polling, zero cloud dependency during operation.
- **True Local Push (`SuperVision`)** — registers a local push listener (default port `18084`, distinct mDNS instance `Liberelie <fab>`) so status, program phase, remaining time, door, and alert changes arrive immediately instead of waiting on a poll.
- **Fast, Non-Blocking Home Assistant Startup** — shares Home Assistant's managed `aiohttp.ClientSession` (`inject-websession`), serializes per-appliance requests with an `asyncio.Lock` to prevent embedded lwIP stalls, bounds mDNS discovery, defers heavy DOP2 reads past startup, and declares `PARALLEL_UPDATES = 0` on every platform.
- **Laundry Fault & Maintenance Code Decoding (W1 / T1)** — reads DOP2 `2/131` (`GLOBAL_NTFCTN_Show`) only when `SignalFailure` or `SignalInfo` is active (zero idle overhead, instant push-triggered refresh when a fault rises) and exposes:
  - `sensor.<appliance>_notification` with plain-English `code`, `severity`, `title`, `meaning`, and `remedy` attributes covering **all 30** firmware fault codes verified on TXD160WP (`2/148`) plus W1 washer faults (`F1`–`F400`, including `F66` Clean airways / plinth filter, `F11` Drainage fault, `F10` Water intake, `F138` Waterproof leak protection).
  - `event.<appliance>_notification` firing `fault` and `info` events for automations.
  - `button.<appliance>_acknowledge_notification` (DOP2 `2/138`) to clear/acknowledge an active notice directly from Home Assistant or the card banner.
- **Persistent Last-Cycle Summary (`sensor.<appliance>_last_cycle`)** — freezes each wash/dry (program, temperature, spin speed / drying step, start time, finish time, duration, energy/water, extras) using `RestoreSensor` so history stays visible through deep sleep and Home Assistant restarts.
- **Auto-Gated Washer Customization & Live Telemetry** — when a DOP2 washer exposes `2/1574` (`idx 0/1`) while awake, dynamically adds writable Temperature, Spin Speed, Soiling, and offered Wash Extra switches plus `liberelie.start_delayed`. Opportunistically probes `2/6193` (`CDV_SensorData`) on running washers to expose live Water Temperature, Water Level, Door Lock, and Detergent Drawer switches where firmware allows — latching permanently off on unsupported firmware with zero ongoing load.
- **Real Hardware Fixes**
  - **EK037 Deep-Sleep (`SyncState: 3`) Guard:** Holds the last synced Door and Remote Control state when a washer's mainboard powers down and its Wi-Fi chip emits dummy zeros (`SignalDoor: false`, `RemoteEnable: [0,0,0]`, `TargetTemperature: [0,0,0]`) — so a propped-open washer door never falsely flips to "Door closed".
  - Filters all Miele int16 temperature sentinels (`<= -32000`, fixing `-32766` → `-558°F` on WXD160 Drain/Spin) and invalid spin-speed sentinels.
  - Suppresses phantom TwinDos entities on washers whose DOP2 `2/1585` device context reports unsupported zeroed containers (e.g. WXD160).
  - Full redacted Home Assistant Diagnostics (`diagnostics.py`) covering config entry, push listener counters, per-device telemetry, and on-demand MCU firmware builds (`2/17`).
- **Bundled Lucent Laundry Card** — automatically registers `/liberelie_static/liberelie-card.js` in Lovelace:
  - `custom:liberelie-pair-card` with **flush stacked tower** (Dryer on top, slim WTV stacking kit, Washer on bottom) or **side-by-side** layout, selectable in the visual card editor.
  - `custom:liberelie-card` for a single washer or dryer.
  - True-to-hardware SVG artwork (Miele W1 Excellence / T1 Excellence) with RPM-scaled drum spin animation, hinged open/closed doors, live DirectSensor screen readout (including fault codes like `F66`), aligned `Door closed`/`Door open` pill, inline fault/maintenance banner with plain-English remedy, and optional floor leak sensor pill.

---

## Installation (Home Assistant Marketplace / HACS)

1. Open **Settings → Marketplace** (or **HACS → Integrations**) in Home Assistant.
2. Open the overflow menu (**⋮**) → **Custom repositories**.
3. Add `https://github.com/nphil/liberelie` as category **Integration**.
4. Install **Liberelie** and restart Home Assistant.
5. Go to **Settings → Devices & Services → Add Integration → Liberelie**.

### Pairing Options

- **Cloud pairing (recommended):** Signs in once to fetch your household `GroupID` + `GroupKey` without disturbing the official Miele app. After setup, no cloud traffic is used.
- **Direct keys:** Paste an existing 16-hex `GroupID` and 128-hex `GroupKey` directly.

---

## Bundled Dashboard Card

Liberelie automatically registers its card resource at `/liberelie_static/liberelie-card.js?v=<version>`.

### Stacked Washer + Dryer (`custom:liberelie-pair-card`)

```yaml
type: custom:liberelie-pair-card
title: Laundry
layout: stacked          # stacked | side_by_side
stacked_order: dryer_top # dryer_top | washer_top
washer_prefix: laundry_room_washer
dryer_prefix: laundry_room_dryer
leak_entity: binary_sensor.laundry_leak_sensor_water_leak # optional
```

### Single Appliance (`custom:liberelie-card`)

```yaml
type: custom:liberelie-card
appliance: washer        # washer | dryer
entity_prefix: laundry_room_washer
```

---

## Laundry Fault Codes (W1 / T1)

| Code | Meaning | Recommended Action |
|---|---|---|
| `F10` | Water intake fault | Open supply tap fully and clean inlet mesh filter |
| `F11` | Drainage fault | Clean lower-left drain pump filter and check drain hose |
| `F16` | Excessive foam | Run Rinse/Spin; reduce detergent dose |
| `F20` | Heating fault | Power-cycle; contact Miele Service if repeated |
| `F34` / `F35` | Door lock / unlock fault | Close door firmly or use emergency release behind drain flap |
| `F50` / `F53` | Drive motor / speed sensor | Reduce load size and power-cycle for 5 minutes |
| `F55` | Max drying time exceeded | Clean door lint filters and lower plinth filter; verify room airflow |
| `F66` | Clean airways / plinth filter | Clean door lint filters, rinse plinth foam filter, vacuum heat exchanger |
| `F92` | Hygiene maintenance due | Run Clean Machine or Sanitize empty |
| `F138` | Waterproof leak protection | Shut off water supply immediately and inspect base tray |
| `F220` | System fault | Unplug for 5 minutes and restart |

Unknown fault IDs are still surfaced verbatim (`F<id>`) so no machine fault is ever hidden.

---

## Credits & License

Liberelie builds directly on the reverse-engineering and Home Assistant foundation of [`tiehfood/ha-miele-at-lan`](https://github.com/tiehfood/ha-miele-at-lan), as well as the broader Miele local-LAN community (`akappner/MieleRESTServer`, `asyncmiele`, `dop2rs`, `pymiele`).

Licensed under the [MIT License](LICENSE).
