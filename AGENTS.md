# Liberelie — Agent & Developer Guide

## What This Repo Is
Liberelie (`custom_components/liberelie`) is nphil's maintained local-only Home Assistant integration for Miele LAN appliances (`MieleH256` / DOP2 / SuperVision push), forked from `tiehfood/ha-miele-at-lan` (`v1.51.0`) and upgraded for HA Platinum quality scale practices, W1/T1 laundry fault decoding, and a bundled Lucent Lovelace card (`www/liberelie-card.js`).

## Repository Layout
- `custom_components/liberelie/` — Integration package (`DOMAIN = "liberelie"`, default push port `18084`, mDNS instance `Liberelie <fab>`).
  - `__init__.py` — Setup and unload, domain services, non-blocking bundled card static path & Lovelace resource registration (see "Startup Flow").
  - `recovery.py` — Watches for appliances setup could not enrol and adds each in place once it answers.
  - `transport.py` / `api.py` — `MieleH256` transport with injected websession (`_owns_session`), per-appliance `asyncio.Lock`, bounded `ClientTimeout`, and single transparent retry on `ServerDisconnectedError` for idempotent `GET`.
  - `push_listener.py` — Local SuperVision HTTP push listener (`web.AppKey("push")`, `client_max_size=65536`, `push_ok_count` / `push_error_count`).
  - `coordinator.py` — Push-first coordinator (`apply_push` + 60s poll reconciliation), EK037 `SyncState == 3` deep-sleep guard, persistent `CycleRecord` (saved and restored by the `last_cycle` sensor), push-triggered DOP2 `2/131` laundry fault refresh (`_push_laundry_signals`), and auto-gated `2/1574` (`idx 0/1`) + `2/6193` washer reads.
  - `const.py` — Constants, complete 49-code `MIELE_LAUNDRY_FAULT_CODES` (verified against live TXD160WP `2/148`), `describe_laundry_notification()`, `is_mainboard_asleep()`, `WASHER_EXTRAS`, and `container_supported()`.
  - `sensor.py`, `binary_sensor.py`, `event.py`, `button.py`, `switch.py`, `select.py`, `number.py`, `light.py`, `fan.py` — Platform entities (`PARALLEL_UPDATES = 0`), including `last_cycle` (`RestoreSensor`, restored into the coordinator), `acknowledge_notification` (`2/138`), auto-gated washer selects/switches, and auto-gated `2/6193` water temp/level/lock/drawer sensors.
  - `services.py` — Domain services: `dump_dop2_leaf`, `dump_rest_resource`, `select_program`, and `start_delayed`.
  - `diagnostics.py` — Redacted config-entry and device diagnostics (including on-demand `2/17` MCU software IDs).
  - `quality_scale.yaml` — HA Bronze/Silver/Gold/Platinum quality checklist.
  - `brand/` — 8 HA brand PNGs (`icon`, `logo`, dark & `@2x`), rendered from `tools/brand/icon.svg` by `tools/render_brand.py`.
  - `www/liberelie-card.js` — BUILT card (committed); never edit it, its source is `card/`.
  - `translations/{en,de}.json` & `strings.json` — Keep synced with `python3 tools/sync_translations.py`.
- `card/` — Source of the two dashboard cards (Lit + TypeScript, esbuild). See "Card".
- `tests/` — Pytest suite (2,630+ tests including `tests/test_liberelie_upgrades.py`).
- `tools/` — `render_brand.py` (brand assets), `sync_translations.py` (translation sync), `miele_lan_provision.py`, `dump_map_countries.py`.

## Startup Flow
`async_setup_entry` does only local work and must stay fast (no appliance or mDNS wait): it binds the push listener port (a taken port fails the entry), forwards the platforms and starts `_Household.connect` with `entry.async_create_background_task`. That task browses mDNS, advertises the listener, enrols, and gives each appliance its coordinator as it answers; platforms add entities through the `appliance_added_signal` dispatcher signal (`async_add_for_each_appliance`). It retries (`CONNECT_RETRY_DELAYS`) while there is nothing to enrol or an attempt fails; appliances that did not answer go to `MissedApplianceWatcher`. Unload cancels the task first. Never add network waits back into setup, and never use `hass.async_create_task` for long work.

## How to Run Tests & Checks
Run the full test suite (prefer `run_on_worker` on busy hosts):
```bash
uv run --python 3.14 --with homeassistant --with pytest --with pytest-asyncio --with pyyaml pytest -q tests/
```
Check translation parity:
```bash
python3 tools/sync_translations.py --check
```
Card: see "Card" below.

Regenerate brand assets (requires Pillow and Chromium):
```bash
uv run --with pillow python3 tools/render_brand.py
```

## Card (`card/`)
nphil chose the original card's layout (drawn machines, badges, status box, button row, small last line) over a full Lucent redesign (card 1.1.0, withdrawn 2026-12-21). Improve it in place; do not change its layout or character without asking him. Surfaces and text come from the Home Assistant theme; the drawings, water blue and warm amber are the card's own.

- `src/core/` — pure logic: `config.ts` (settings; every card 1.0 option still works), `entities.ts` (finds entities by device and translation key, so renames do not break it), `model.ts` (what a machine is doing, in words), `labels.ts`.
- `src/art/machine.ts` — the washer and dryer drawings. State changes only switch `data-motion` / `data-door`; only `transform` and `opacity` animate, paused while off screen.
- `src/styles.ts` — the look, in the original card's class names; the changes made since are the block at its end.
- `src/card.ts` — both cards. The `hass` setter compares only the card's own entities, so other state changes in the house never redraw it. Buttons that cannot work in the current state are greyed out, never hidden.
- `src/ui/editor.ts` — editors on Home Assistant's `ha-form`.
- If a translation key, attribute (`last_cycle`, `active_notification`) or service changes in Python, change `entities.ts` / `model.ts` with it.

```bash
cd card
NODE_ENV=development npm ci --include=dev
npm run typecheck && npm test
npm run build                 # writes ../custom_components/liberelie/www/liberelie-card.js; commit it
npm run dev                   # preview page with fake machines on http://127.0.0.1:8772
npm run shots -- --cdp http://127.0.0.1:PORT [--docs]   # pictures plus overlap, clipping, 320 px and 200 % text checks
```

## Release & Deploy Flow
1. Bump `version` in `custom_components/liberelie/manifest.json` and in `card/package.json` and `card/src/version.ts`, then rebuild the card.
2. Run `sync_translations.py --check`, the card's tests and build, and full `pytest`.
3. Commit and push to `origin main` (`github.com/nphil/liberelie`).
4. Tag `vX.Y.Z` and publish a GitHub Release (`gh release create vX.Y.Z ...`).
5. Update on Home Assistant via Marketplace (`ha_manage_hacs`) and restart HA. Never SSH into HAOS for Liberelie deploys.
