"""Regressions for faults found reviewing the 1.0 washer and dryer additions."""
from __future__ import annotations

import asyncio
from dataclasses import asdict
from types import MappingProxyType, SimpleNamespace

import pytest
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.restore_state import RestoredExtraData

import custom_components.liberelie as liberelie
from custom_components.liberelie import diagnostics, services
from custom_components.liberelie.const import MieleAppliance
from custom_components.liberelie.coordinator import CycleRecord
from custom_components.liberelie.dop2 import Notifications
from custom_components.liberelie.recovery import MissedApplianceWatcher
from custom_components.liberelie.sensor import MieleLanLastCycleSensor
from tests.support import _RecordingZeroconf, make_coordinator

pytestmark = pytest.mark.asyncio


def _washer(tmp_path, state, **data):
    coord = make_coordinator(
        tmp_path, SimpleNamespace(route="000000000001"),
        state=state, ident={"device_type": "1", "protocol_version": 3}, **data,
    )
    coord._device_context_answered = True
    return coord


def _last_cycle_sensor(coord, saved, state="Cottons"):
    sensor = MieleLanLastCycleSensor(coord)

    async def _extra():
        return None if saved is None else RestoredExtraData(saved)

    async def _state():
        return SimpleNamespace(state=state)

    sensor.async_get_last_extra_data = _extra
    sensor.async_get_last_state = _state
    sensor.async_on_remove = lambda func: None
    return sensor


async def test_last_cycle_survives_a_restart(tmp_path) -> None:
    before = _washer(tmp_path / "a", {"Status": 7})
    before._data.last_cycle = CycleRecord(
        outcome="finished", program_id=1, program_name="Cottons", energy_kwh=0.5,
    )
    before.data = before._data
    saved = _last_cycle_sensor(before, None).extra_restore_state_data.as_dict()

    after = _washer(tmp_path / "b", {"Status": 1})
    after.data = after._data
    sensor = _last_cycle_sensor(after, saved)
    await sensor.async_added_to_hass()

    assert sensor.native_value == "Cottons"
    assert sensor.extra_state_attributes["energy_kwh"] == 0.5
    # It is written out again, so a second restart keeps it too.
    assert sensor.extra_restore_state_data.as_dict() == saved


async def test_last_cycle_saved_by_the_previous_release_is_restored(tmp_path) -> None:
    saved = asdict(CycleRecord(outcome="finished", program_id=1))
    del saved["program_name"]  # 1.0.x stored the name only as the state
    coord = _washer(tmp_path, {"Status": 1})
    coord.data = coord._data
    sensor = _last_cycle_sensor(coord, saved)

    await sensor.async_added_to_hass()

    assert sensor.native_value == "Cottons"
    assert sensor.extra_state_attributes["outcome"] == "finished"


@pytest.mark.parametrize(
    "status,outcome", [(5, "running"), (7, "finished"), (1, "interrupted")]
)
async def test_restored_running_cycle_is_reconciled_with_the_state(tmp_path, status, outcome) -> None:
    coord = _washer(tmp_path, {"Status": status})
    coord.restore_cycle(asdict(CycleRecord(outcome="running", program_id=1)))

    assert coord._data.last_cycle.outcome == outcome


async def test_restored_start_time_is_kept_for_the_cycle_still_running(tmp_path) -> None:
    coord = _washer(tmp_path, {"Status": 5, "ProgramID": 1})
    coord._sync_state_tracking(coord._data.state)

    coord.restore_cycle(asdict(CycleRecord(
        outcome="running", program_id=1, started_at="2026-01-01T00:00:00+00:00",
    )))

    assert coord._data.last_cycle.started_at == "2026-01-01T00:00:00+00:00"


async def test_finished_cycle_does_not_take_the_previous_cycles_totals(tmp_path) -> None:
    coord = _washer(tmp_path, {"Status": 5, "ProgramID": 1})
    coord._data.device_context = {
        "current_energy_wh": 400, "current_water_l": 30,
        "last_energy_wh": 900, "last_water_l": 80,
    }
    coord._sync_state_tracking(coord._data.state)
    coord._sync_state_tracking(coord._data.state)

    coord._sync_state_tracking({"Status": 7})

    record = coord._data.last_cycle
    assert (record.outcome, record.energy_kwh, record.water_l) == ("finished", 0.4, 30)


@pytest.mark.parametrize("asleep", [False, True])
async def test_live_readings_and_options_are_dropped_after_the_cycle(tmp_path, asleep) -> None:
    coord = _washer(
        tmp_path, {"Status": 1}, washer_sensor_data={"door_locked": True},
        washer_options=SimpleNamespace(), mainboard_asleep=asleep,
    )

    await coord._maybe_refresh_washer_sensor_data()
    await coord._maybe_refresh_washer_options()

    assert coord._data.washer_sensor_data is None
    assert coord._data.washer_options is None


async def test_cleared_signals_clear_notifications_even_after_the_leaf_stopped(tmp_path) -> None:
    coord = _washer(tmp_path, {"Status": 5}, notifications=Notifications(error_ids=(1,)))
    coord._notifications_leaf.unsupported()

    await coord._refresh_laundry_notifications()

    assert coord._data.notifications == Notifications()


async def test_signals_cleared_during_the_read_win_over_its_result(tmp_path) -> None:
    coord = _washer(tmp_path, {"Status": 5, "SignalFailure": True})

    async def _read():
        coord._data.state = {"Status": 5}
        return 200, b"", None, Notifications(error_ids=(1,))

    coord._read_notifications = _read
    await coord._refresh_laundry_notifications()

    assert coord._data.notifications == Notifications()


async def test_delayed_start_refuses_a_dryer(monkeypatch) -> None:
    dryer = SimpleNamespace(
        device_type=MieleAppliance.TUMBLE_DRYER, washer_options_supported=False,
    )
    monkeypatch.setattr(services, "_resolve_fab", lambda hass, device_id: "1")
    monkeypatch.setattr(services, "_resolve_coordinator", lambda hass, fab: dryer)
    call = SimpleNamespace(hass=None, data={"device_id": "d", "delay_minutes": 10})

    with pytest.raises(HomeAssistantError, match="washing machines"):
        await services._async_start_delayed(call)


async def test_diagnostics_hide_fab_numbers_and_the_wlan() -> None:
    fab = "000123456789"
    coord = SimpleNamespace(
        data=None, device_type=1, protocol_version=3, push_mode=False,
        _push_count=0, last_update_success=True, client=None,
    )
    coord.data = SimpleNamespace(
        ident={"fab_number": fab}, state={},
        wlan={"SSID": "home-net", "IP": "192.0.2.3", "RSSI": -50}, dop2={},
        notifications=None, program_list=None,
    )
    entry = SimpleNamespace(
        version=2, minor_version=2,
        data={"static_ips": {fab: "192.0.2.3"}},
        options=MappingProxyType({"static_ips": {fab: "192.0.2.3"}}),
        runtime_data=SimpleNamespace(coordinators={fab: coord}, listener=None),
    )

    dump = str(await diagnostics.async_get_config_entry_diagnostics(None, entry))

    assert fab not in dump and "home-net" not in dump
    assert "-50" in dump


async def test_watcher_first_checks_run_before_the_periodic_interval() -> None:
    probed: list[str] = []

    async def _probe(ip: str) -> list[str]:
        probed.append(ip)
        return []

    watcher = MissedApplianceWatcher(
        missing_fabs={"1"}, enrolled_ips=set(), known_addresses={"1": "192.0.2.1"},
        group_id="aa", exclude_ha_fab="9", probe=_probe, add=None, zeroconf=None,
        create_task=lambda coro, name: asyncio.create_task(coro),
        first_checks=(0.0, 0.0),
    )
    await watcher.async_start()
    async with asyncio.timeout(5):
        while len(probed) < 2:
            await asyncio.sleep(0)
    await watcher.async_stop()


async def test_card_is_registered_before_any_dashboard_loaded_the_resources(monkeypatch) -> None:
    class _Resources:
        def __init__(self) -> None:
            self.items: list[dict] | None = None

        async def async_get_info(self) -> dict:
            self.items = self.items or []
            return {}

        def async_items(self) -> list[dict]:
            return self.items

        async def async_create_item(self, data: dict) -> None:
            self.items.append(data)

    async def _integration(hass, domain):
        return SimpleNamespace(version="9.9.9")

    monkeypatch.setattr(liberelie, "async_get_integration", _integration)
    resources = _Resources()
    hass = SimpleNamespace(
        data={"lovelace": SimpleNamespace(resources=resources, resource_mode="storage")}
    )

    await liberelie._async_add_card_resource(hass)

    assert [item["url"].split("?")[1] for item in resources.items] == ["v=9.9.9"]


async def test_readvertising_replaces_and_a_cancelled_registration_is_withdrawn() -> None:
    zc = _RecordingZeroconf([])
    listener = liberelie.MielePushListener(
        our_fab="000999000001", group_id="AA" * 8, group_key="00" * 64,
        host_ip="192.0.2.1", port=18082, on_push=None, zeroconf=zc,
    )
    await listener.advertise("192.0.2.1")
    first = list(zc.live)
    await listener.advertise("192.0.2.1")
    assert zc.live == first
    await listener.advertise("192.0.2.2")
    assert len(zc.live) == len(first)
    await listener.stop()
    assert zc.live == []

    async def _cancelled(info, allow_name_change=False):
        zc.live.append(info)
        raise asyncio.CancelledError

    zc.async_register_service = _cancelled
    with pytest.raises(asyncio.CancelledError):
        await listener.advertise("192.0.2.1")
    assert zc.live == []
