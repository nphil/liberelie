"""Redacted diagnostics for Liberelie config entries and devices."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr

from . import MieleLanConfigEntry
from .const import (
    CONF_GROUP_ID,
    CONF_GROUP_KEY,
    CONF_REFRESH_TOKEN,
    CONF_STATIC_IPS,
    DOMAIN,
)
from .dop2 import parse_software_ids

TO_REDACT: set[str] = {
    CONF_GROUP_ID,
    CONF_GROUP_KEY,
    CONF_REFRESH_TOKEN,
    "access_token",
    "Key",
    "group_id",
    "group_key",
    "fabNr",
    "fab",
    "fab_number",
    "xkm_fab_number",
    # /WLAN/: the home network's name and addresses.
    "SSID",
    "BSSID",
    "MAC",
    "IP",
    "Gateway",
    "Netmask",
    "DNS1",
    "DNS2",
}


def _without_fabs(config: dict[str, Any]) -> dict[str, Any]:
    """The static-IP map is keyed by fab number, which redaction by key misses."""
    static_ips = config.get(CONF_STATIC_IPS)
    if not static_ips:
        return config
    return {
        **config,
        CONF_STATIC_IPS: {
            f"appliance_{idx}": ip for idx, ip in enumerate(static_ips.values(), 1)
        },
    }


def _coord_snapshot(coord: Any) -> dict[str, Any]:
    data = coord.data
    notifications = data.notifications if data else None
    return {
        "device_type": str(coord.device_type),
        "protocol_version": coord.protocol_version,
        "push_mode": coord.push_mode,
        "push_count": coord._push_count,
        "last_update_success": coord.last_update_success,
        "clock_offset_s": getattr(coord.client, "clock_offset", 0),
        "ident": data.ident if data else {},
        "state": data.state if data else {},
        "wlan": data.wlan if data else {},
        "dop2_keys": sorted(data.dop2.keys()) if data else [],
        "notifications": asdict(notifications) if notifications is not None else None,
        "mainboard_asleep": getattr(data, "mainboard_asleep", False) if data else False,
        "last_synced_door_open": getattr(data, "last_synced_door_open", None) if data else None,
        "last_cycle": asdict(data.last_cycle) if data and getattr(data, "last_cycle", None) else None,
        "program_list_count": len(data.program_list) if data and data.program_list else 0,
    }


async def _fetch_mcu_software_ids(coord: Any) -> list[dict[str, Any]]:
    """Best-effort on-demand read of DOP2 2/17 (SYS_SoftwareIds) for diagnostics only."""
    if not coord or getattr(coord, "protocol_version", None) == 2:
        return []
    try:
        raw = await coord.client.read_dop2(2, 17)
        return parse_software_ids(raw)
    except Exception:  # noqa: BLE001
        return []


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant, entry: MieleLanConfigEntry
) -> dict[str, Any]:
    """Return redacted diagnostics for a Liberelie household entry."""
    runtime = getattr(entry, "runtime_data", None)
    listener = runtime.listener if runtime else None
    appliances = (
        {
            f"appliance_{idx}": _coord_snapshot(coord)
            for idx, coord in enumerate(runtime.coordinators.values(), 1)
        }
        if runtime
        else {}
    )
    payload: dict[str, Any] = {
        "entry": {
            "version": entry.version,
            "minor_version": entry.minor_version,
            "data": _without_fabs(dict(entry.data)),
            "options": _without_fabs(dict(entry.options)),
        },
        "listener": {
            "active": listener is not None,
            "port": listener._port if listener else None,
            "push_ok_count": listener.push_ok_count if listener else 0,
            "push_error_count": listener.push_error_count if listener else 0,
        },
        "appliances": appliances,
    }
    return async_redact_data(payload, TO_REDACT)


async def async_get_device_diagnostics(
    hass: HomeAssistant, entry: MieleLanConfigEntry, device: dr.DeviceEntry
) -> dict[str, Any]:
    """Return redacted diagnostics for a single Liberelie appliance."""
    runtime = getattr(entry, "runtime_data", None)
    fab = next(
        (ident for domain, ident in device.identifiers if domain == DOMAIN),
        None,
    )
    coord = runtime.coordinators.get(fab) if runtime and fab else None
    coord_snap = _coord_snapshot(coord) if coord else None
    if coord_snap is not None:
        coord_snap["mcu_software_ids"] = await _fetch_mcu_software_ids(coord)
    payload: dict[str, Any] = {
        "device": {
            "name": device.name,
            "manufacturer": device.manufacturer,
            "model": device.model,
            "model_id": device.model_id,
            "sw_version": device.sw_version,
            "hw_version": device.hw_version,
        },
        "coordinator": coord_snap,
    }
    return async_redact_data(payload, TO_REDACT)
