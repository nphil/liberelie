"""Tests for Liberelie-specific bug fixes, laundry notifications, transport resiliency, and diagnostics."""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import aiohttp
import pytest

from custom_components.liberelie.api import MieleLanClient
from custom_components.liberelie.const import (
    MieleAppliance,
    container_supported,
    describe_laundry_notification,
)
from custom_components.liberelie.diagnostics import async_get_config_entry_diagnostics
from custom_components.liberelie.dop2 import Notifications
from custom_components.liberelie.event import MieleLanNotificationEvent
from custom_components.liberelie.push_listener import PushEvent
from custom_components.liberelie.sensor import (
    MieleLanNotificationSensor,
    _spin_speed_or_none,
    _temp_or_none,
)
from custom_components.liberelie.transport import MieleTransport
from tests.support import ScriptedTransport


def test_temp_or_none_filters_all_miele_sentinels():
    # Live-verified on WXD160 Drain/Spin: TargetTemperature=[-32766, -32768, -32768]
    assert _temp_or_none([-32766, -32768, -32768], 0) is None
    assert _temp_or_none([-32768], 0) is None
    assert _temp_or_none([-32767], 0) is None
    assert _temp_or_none([4000], 0) == 40.0
    assert _temp_or_none([0], 0) == 0.0
    assert _temp_or_none([-1800], 0) == -18.0


def test_spin_speed_sentinel_guard():
    assert _spin_speed_or_none({"SpinningSpeed": 1600}) == 1600
    assert _spin_speed_or_none({"SpinningSpeed": 0}) == 0
    assert _spin_speed_or_none({"SpinningSpeed": -32768}) is None
    assert _spin_speed_or_none({"SpinningSpeed": 65535}) is None


def test_container_supported_suppresses_non_twindos_placeholders():
    # Exact zeroed container observed on WXD160 2/1585
    placeholder = {
        "bitmask_inserted": False,
        "bitmask_empty": False,
        "bitmask_supported": False,
        "bitmask_active": False,
        "bitmask_low_level": False,
        "container_size_ml": 0,
        "initial_dosage_ml": 0,
        "current_dosage_ml": 0,
        "filling_level_pct": 0,
    }
    assert container_supported(placeholder) is False
    real_container = {**placeholder, "bitmask_supported": True, "container_size_ml": 1400}
    assert container_supported(real_container) is True


def test_describe_laundry_notification_faults_and_info():
    # Known dryer airflow/plinth fault F66
    res = describe_laundry_notification(info_ids=(177,), error_ids=(66,))
    assert res["code"] == "F66"
    assert res["severity"] == "fault"
    assert "plinth" in res["title"].lower() or "airways" in res["title"].lower()
    assert res["remedy"]

    # Unknown fault preserves F-code cleanly
    unk = describe_laundry_notification(info_ids=(), error_ids=(74,))
    assert unk["state"] == "fault_f74"
    assert unk["code"] == "F74"
    assert unk["severity"] == "fault"

    # Known info code
    info = describe_laundry_notification(info_ids=(177,), error_ids=())
    assert info["state"] == "clean_filters"
    assert info["code"] == "Info 177"
    assert info["severity"] == "info"

    # Empty
    none_res = describe_laundry_notification(info_ids=(), error_ids=())
    assert none_res["state"] == "none"
    assert none_res["severity"] == "none"


@pytest.mark.asyncio
async def test_laundry_notification_sensor_exposes_rich_attributes(new_coordinator):
    coord = new_coordinator(
        MieleLanClient(ScriptedTransport(), "000177191910"),
        state={"Status": 5, "SignalFailure": True},
        ident={"device_type": str(int(MieleAppliance.TUMBLE_DRYER)), "protocol_version": 4},
        fab="000177191910",
    )
    coord.data = coord._data
    coord.data.notifications = Notifications(info_ids=(), error_ids=(66,), query_ids=())
    sensor = MieleLanNotificationSensor(coord)
    assert sensor.native_value == "fault_f66"
    attrs = sensor.extra_state_attributes
    assert attrs["code"] == "F66"
    assert attrs["severity"] == "fault"
    assert "plinth" in attrs["remedy"].lower()
    assert attrs["error_ids"] == [66]


@pytest.mark.asyncio
async def test_laundry_notification_event_fires_fault_and_info(new_coordinator):
    coord = new_coordinator(
        MieleLanClient(ScriptedTransport(), "000177191910"),
        state={"Status": 5, "SignalFailure": True},
        ident={"device_type": str(int(MieleAppliance.TUMBLE_DRYER)), "protocol_version": 4},
        fab="000177191910",
    )
    coord.data = coord._data
    coord.data.notifications = Notifications(info_ids=(177,), error_ids=(66,), query_ids=())
    entity = MieleLanNotificationEvent(coord)
    fired: list[tuple[str, dict]] = []
    entity._trigger_event = lambda event_type, data=None: fired.append((event_type, data or {}))  # type: ignore[method-assign]
    entity.async_write_ha_state = lambda: None  # type: ignore[method-assign]
    entity._fire_new()
    assert [kind for kind, _ in fired] == ["fault", "info"]
    assert fired[0][1]["code"] == "F66"
    assert fired[1][1]["code"] == "Info 177"
    # Second call with same notifications must not re-fire
    fired.clear()
    entity._fire_new()
    assert fired == []


@pytest.mark.asyncio
async def test_push_laundry_signals_refreshes_on_rise_and_clears_on_drop(new_coordinator):
    coord = new_coordinator(
        MieleLanClient(ScriptedTransport(), "000151546452"),
        state={"Status": 5, "SignalInfo": False, "SignalFailure": False},
        ident={"device_type": str(int(MieleAppliance.WASHING_MACHINE)), "protocol_version": 4},
        fab="000151546452",
    )
    coord.data = coord._data
    coord._data.notifications = Notifications()
    scheduled: list[object] = []

    def _fake_bg_task(hass, coro, name):
        scheduled.append(name)
        coro.close()

    coord.entry = SimpleNamespace(async_create_background_task=_fake_bg_task)
    # SignalFailure rises False -> True: triggers immediate DOP2 2/131 refresh task
    coord.apply_push(
        PushEvent(
            host_name="000151546452",
            peer_fab="000151546452",
            resource="/Devices/000151546452/State/",
            content={"SignalFailure": True},
            raw_plain="{}",
        )
    )
    assert len(scheduled) == 1

    # Simulate populated fault, then SignalFailure clears -> notifications reset immediately
    coord._data.notifications = Notifications(error_ids=(11,))
    coord.apply_push(
        PushEvent(
            host_name="000151546452",
            peer_fab="000151546452",
            resource="/Devices/000151546452/State/",
            content={"SignalFailure": False},
            raw_plain="{}",
        )
    )
    assert coord._data.notifications == Notifications()


@pytest.mark.asyncio
async def test_injected_websession_is_not_closed_on_transport_close():
    fake_session = SimpleNamespace(closed=False, close=AsyncMock())
    transport = MieleTransport(
        "192.168.1.177",
        bytes.fromhex("0123456789ABCDEF"),
        bytes.fromhex("00" * 64),
        timeout=5.0,
        session=fake_session,  # type: ignore[arg-type]
    )
    await transport.close()
    fake_session.close.assert_not_awaited()


@pytest.mark.asyncio
async def test_diagnostics_redacts_secrets(new_coordinator):
    coord = new_coordinator(
        ScriptedTransport(),
        state={"Status": 5},
        ident={"device_type": "1", "fab_number": "000151546452"},
    )
    runtime = SimpleNamespace(
        coordinators={"000151546452": coord},
        listener=SimpleNamespace(_port=18084, push_ok_count=5, push_error_count=0),
    )
    entry = SimpleNamespace(
        version=2,
        minor_version=2,
        data={"group_id": "SECRETGID", "group_key": "SECRETKEY", "devices": [{"fabNr": "000151546452"}]},
        options={},
        runtime_data=runtime,
    )
    diag = await async_get_config_entry_diagnostics(None, entry)  # type: ignore[arg-type]
    assert diag["entry"]["data"]["group_id"] == "**REDACTED**"
    assert diag["entry"]["data"]["group_key"] == "**REDACTED**"
    assert diag["listener"]["port"] == 18084
    assert diag["listener"]["push_ok_count"] == 5


@pytest.mark.asyncio
async def test_deep_sleep_sync_state_3_preserves_open_door_and_remote(new_coordinator):
    from custom_components.liberelie.binary_sensor import _door_open
    from custom_components.liberelie.sensor import _remote_control_value

    coord = new_coordinator(
        MieleLanClient(ScriptedTransport(), "000151546452"),
        state={"Status": 1, "SignalDoor": True, "RemoteEnable": [15, 0, 0], "SyncState": 2},
        ident={"device_type": str(int(MieleAppliance.WASHING_MACHINE)), "protocol_version": 4},
        fab="000151546452",
    )
    coord.data = coord._data
    coord._sync_state_tracking(coord._data.state)
    assert _door_open(coord.data) is True
    assert _remote_control_value(coord.data) == "full"

    # EK037 enters deep sleep (SyncState 3) and zeroes SignalDoor/RemoteEnable
    coord.apply_push(
        PushEvent(
            host_name="000151546452",
            peer_fab="000151546452",
            resource="/Devices/000151546452/State/",
            content={
                "Status": 1,
                "SignalDoor": False,
                "RemoteEnable": [0, 0, 0],
                "TargetTemperature": [0, 0, 0],
                "SyncState": 3,
            },
            raw_plain="{}",
        )
    )
    assert coord.data.mainboard_asleep is True
    assert _door_open(coord.data) is True
    assert _remote_control_value(coord.data) == "full"


@pytest.mark.asyncio
async def test_deep_sleep_from_cold_start_returns_unknown_door(new_coordinator):
    from custom_components.liberelie.binary_sensor import _door_open

    coord = new_coordinator(
        MieleLanClient(ScriptedTransport(), "000151546452"),
        state={"Status": 1, "SignalDoor": False, "RemoteEnable": [0, 0, 0], "SyncState": 3},
        ident={"device_type": str(int(MieleAppliance.WASHING_MACHINE)), "protocol_version": 4},
        fab="000151546452",
    )
    coord.data = coord._data
    coord._sync_state_tracking(coord._data.state)
    assert coord.data.mainboard_asleep is True
    assert _door_open(coord.data) is None


@pytest.mark.asyncio
async def test_last_cycle_record_tracks_and_freezes_completed_wash(new_coordinator):
    from custom_components.liberelie.sensor import MieleLanLastCycleSensor

    coord = new_coordinator(
        MieleLanClient(ScriptedTransport(), "000151546452"),
        state={"Status": 5, "ProgramID": 1, "TargetTemperature": [4000, -32768, -32768], "SpinningSpeed": 1600, "SyncState": 2},
        ident={"device_type": str(int(MieleAppliance.WASHING_MACHINE)), "protocol_version": 4},
        fab="000151546452",
    )
    coord.data = coord._data
    coord._sync_state_tracking(coord._data.state)
    sensor = MieleLanLastCycleSensor(coord)
    assert sensor.native_value == "cottons"
    assert sensor.extra_state_attributes["outcome"] == "running"
    assert sensor.extra_state_attributes["temperature_c"] == 40.0
    assert sensor.extra_state_attributes["spin_speed_rpm"] == 1600

    # Cycle finishes
    coord._data.state = {"Status": 7, "ProgramID": 1, "ElapsedTime": [0, 54], "SyncState": 2}
    coord._sync_state_tracking(coord._data.state)
    assert sensor.extra_state_attributes["outcome"] == "finished"
    assert sensor.extra_state_attributes["duration_min"] == 54


def test_txd160wp_firmware_fault_catalog_complete():
    for code in (1, 2, 3, 4, 36, 38, 40, 41, 43, 45, 47, 50, 53, 55, 62, 66, 93, 102, 104, 107, 108, 156, 157, 158, 159, 199, 206, 207, 260, 400):
        res = describe_laundry_notification((), (code,))
        assert res["code"] == f"F{code}"
        assert res["severity"] == "fault"
        assert not res["title"].startswith("Fault F"), f"F{code} missing curated title"


def test_notification_ack_payload_wire_format():
    from custom_components.liberelie.api import build_notification_ack_payload
    from custom_components.liberelie.dop2 import _walk_fields
    import struct

    raw = build_notification_ack_payload(info_id=177, error_id=66, query_id=0, option=1)
    ln, u, leaf, i1, i2, cnt = struct.unpack_from(">HHHHHH", raw)
    assert (u, leaf, cnt) == (2, 138, 5)
    assert ln == len(raw) - 2
    fields, _ = _walk_fields(raw, 12, cnt)
    assert fields[1][1] == 177
    assert fields[3][1] == 66
    assert fields[5][1] == 1


def test_parse_washer_sensor_data_2_6193():
    import struct
    from custom_components.liberelie.dop2 import parse_washer_sensor_data

    # Build a synthetic DOP2 2/6193 with field 1 (water_level=145mm), field 5 (door_lock=True),
    # field 9 (ntc1=42°C), field 14 (drawer=False) as AnnotatedValue MStructs (sub-field 2 = value)
    def ann(idx, dtype, val_bytes):
        inner = struct.pack(">HB", 2, dtype) + val_bytes
        return struct.pack(">HBH", idx, 0x10, 1) + inner

    attrs = (
        ann(1, 0x05, struct.pack(">H", 145))
        + ann(5, 0x01, b"\x01")
        + ann(9, 0x02, b"\x2a")
        + ann(14, 0x01, b"\x00")
    )
    hdr = struct.pack(">HHHHH", 2, 6193, 0, 0, 4)
    raw = struct.pack(">H", len(hdr) + len(attrs)) + hdr + attrs
    parsed = parse_washer_sensor_data(raw)
    assert parsed == {
        "water_level_mm": 145,
        "water_temperature_c": 42,
        "ntc_temperature2_c": None,
        "door_locked": True,
        "detergent_drawer_open": False,
    }
