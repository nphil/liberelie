"""Liberelie — local Home Assistant integration.

Two setup paths share most plumbing:

* **Cloud-pair entry** (`flow_kind == "cloud"`): one entry per household, contains
  the cloud-issued GroupKey + the household devices list. We spin up a
  per-household push listener and one coordinator per device.

* **Manual entry** (`flow_kind == "manual"`): legacy single-device entry from
  the older locally-provisioned key flow. No push listener (polling-only).
"""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from homeassistant.components import zeroconf as ha_zeroconf
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import CALLBACK_TYPE, HomeAssistant
from homeassistant.helpers import config_validation as cv, device_registry as dr
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .api import MieleLanClient
from .const import (
    CARD_FILE,
    CARD_URL,
    CONF_ADVERTISE_ADDRESS,
    CONF_PUSH_UPDATES,
    CONF_DEVICES,
    CONF_GROUP_ID,
    CONF_GROUP_KEY,
    CONF_HA_FAB,
    CONF_HA_PORT,
    CONF_REFRESH_TOKEN,
    CONF_STATIC_IPS,
    DATA_ENROLLED_HOSTS,
    DEFAULT_HA_PUSH_PORT,
    DOMAIN,
    STATIC_URL_PATH,
)
from .coordinator import MieleLanCoordinator
from .enrollment import (
    DeviceIpResolver,
    EnrolledDevice,
    cleanup_stale_subscriptions,
    enroll_all,
    enroll_device,
    mdns_discover_household,
    mdns_household_ids,
    signed_get_fabs,
)
from .enrollment_report import (
    LEGACY_ISSUE_ID_PREFIX,
    FailedDevice,
    issue_id,
    issue_ids,
    issue_translation_placeholders,
    summary_line,
)
from .entity import appliance_added_signal, model_label
from .recovery import MissedApplianceWatcher
from .push_listener import (
    MielePushListener,
    PushEvent,
    detect_lan_ip,
    detect_lan_ip_toward,
    resolve_advertise_ip,
)
from .services import async_remove_services, async_setup_services

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
WWW = Path(__file__).parent / "www"

PLATFORMS: list[Platform] = [
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
    Platform.EVENT,
    Platform.FAN,
    Platform.LIGHT,
    Platform.NUMBER,
    Platform.SELECT,
    Platform.SENSOR,
    Platform.SWITCH,
]


@dataclass
class MieleLanRuntimeData:
    """What a cloud entry runs: setup fills it, an appliance added in place
    later joins it, pushes and the platforms read it, unload releases it."""

    coordinators: dict[str, MieleLanCoordinator] = field(default_factory=dict)
    listener: MielePushListener | None = None
    clients: list[MieleLanClient] = field(default_factory=list)
    setup_complete: bool = False
    connect_task: asyncio.Task | None = None
    recovery: MissedApplianceWatcher | None = None
    options_unsub: CALLBACK_TYPE | None = None


# Seconds between background attempts to reach a household that has nothing to
# enrol yet; the last one repeats.
CONNECT_RETRY_DELAYS = (15.0, 30.0, 60.0, 120.0, 300.0, 600.0)
# Early re-checks by the recovery watcher when no appliance is working yet.
FIRST_CHECKS = (15.0, 30.0, 60.0, 120.0, 240.0)

type MieleLanConfigEntry = ConfigEntry[MieleLanRuntimeData]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register domain actions and serve the bundled Lucent card without blocking startup."""
    async_setup_services(hass)
    hass.async_create_background_task(_async_register_card(hass), f"{DOMAIN} register card")
    return True


async def _async_register_card(hass: HomeAssistant) -> None:
    """Serve ``www/`` and register the bundled Lucent card in storage-mode Lovelace."""
    try:
        card = WWW / CARD_FILE
        if not card.is_file():
            return
        http = getattr(hass, "http", None)
        if http is None:
            return
        from homeassistant.components.http import StaticPathConfig  # noqa: PLC0415

        await http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL_PATH, str(WWW), cache_headers=False)]
        )
        async_at_started(hass, _async_add_card_resource)
    except Exception:  # noqa: BLE001 - optional UI helper must never break setup
        _LOGGER.exception("Could not register bundled %s card", DOMAIN)


async def _async_add_card_resource(hass: HomeAssistant) -> None:
    """Create or version-bump the storage-mode Lovelace resource for the card."""
    try:
        lovelace = hass.data.get("lovelace")
        resources = getattr(lovelace, "resources", None)
        mode = getattr(lovelace, "resource_mode", None) or getattr(lovelace, "mode", None)
        if resources is None or mode != "storage":
            return
        # Lovelace loads the stored resources on first use; do it now, or an
        # HA nobody has opened a dashboard on yet would never get the card.
        await resources.async_get_info()
        integration = await async_get_integration(hass, DOMAIN)
        url = f"{CARD_URL}?v={integration.version}"
        existing = next(
            (
                item
                for item in resources.async_items()
                if item.get("url", "").split("?")[0] == CARD_URL
            ),
            None,
        )
        if existing is None:
            await resources.async_create_item({"res_type": "module", "url": url})
            _LOGGER.info("Registered %s card resource %s", DOMAIN, url)
        elif existing["url"] != url:
            await resources.async_update_item(existing["id"], {"res_type": "module", "url": url})
            _LOGGER.info("Updated %s card resource to %s", DOMAIN, url)
    except Exception:  # noqa: BLE001
        _LOGGER.exception("Could not add %s Lovelace card resource", DOMAIN)


async def async_setup_entry(hass: HomeAssistant, entry: MieleLanConfigEntry) -> bool:
    """Set up Liberelie from a config entry. Both flow kinds (cloud OAuth and
    direct-keys with mDNS discovery) share the same runtime — one household
    entry, multi-device, push-first."""
    async_setup_services(hass)
    flow_kind = entry.data.get("flow_kind", "cloud")
    if flow_kind == "manual":
        # Legacy v1 single-device entries from pre-0.3.0 installs. Migrate
        # in-place to the new schema; the user can re-add via the menu.
        _LOGGER.warning(
            "config entry %s is in the old single-device schema — please "
            "remove and re-add via Settings → Devices & Services",
            entry.entry_id,
        )
        return False
    return await _setup_cloud(hass, entry)


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """2.1 → 2.2: drop the Miele refresh token, which nothing ever used.
    Version 1 entries are the legacy single-device schema and stay unloaded."""
    if entry.version != 2:
        return False
    if entry.minor_version < 2:
        hass.config_entries.async_update_entry(
            entry,
            data={k: v for k, v in entry.data.items() if k != CONF_REFRESH_TOKEN},
            minor_version=2,
        )
    return True


def _merge_mdns_adoptions(
    devices: list[dict[str, Any]], mdns_results: list[dict[str, Any]]
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Union mDNS-confirmed fabs (or ones given a static IP) into the cloud
    worklist.

    A fab already present under either the `fabNr` or `fab` key (the two
    shapes `enroll_all` accepts) is not duplicated. Returns the merged
    worklist and the subset that was newly appended, in the same dict shape
    the enrollment worklist already uses.
    """
    known = {d.get("fabNr") or d.get("fab") for d in devices}
    known.discard(None)
    adopted = [
        {"fabNr": r["fabNr"], "deviceType": r.get("deviceType", 0), "deviceName": ""}
        for r in mdns_results
        if r.get("fabNr") and r["fabNr"] not in known
    ]
    return devices + adopted, adopted


def _push_unmatched_fab_action(
    expected_fabs: set[str], setup_complete: bool, fab: str,
) -> tuple[str, int]:
    """Decide how loudly to log a push whose fab has no coordinator yet.

    Enrollment creates a device's `/Subscriptions` entry (so the appliance
    starts pushing) before `_setup_cloud` spawns that device's coordinator —
    a push for a fab on our worklist during that window is an expected race,
    not an anomaly. Once setup has finished building every coordinator it
    expects to, a push with no coordinator is unexplained: a foreign
    appliance, or one that failed to enrol.
    """
    if not setup_complete and fab in expected_fabs:
        return "setup_in_progress", logging.DEBUG
    return "unknown", logging.WARNING


async def _setup_cloud(hass: HomeAssistant, entry: MieleLanConfigEntry) -> bool:
    """Cloud-pair path: load the entry without waiting for any appliance.

    Only local work happens here: the push listener binds its port (so a
    taken port still fails the entry with an error) and the platforms are
    forwarded. Finding and enrolling the appliances, which are often asleep,
    runs in `_Household.connect` as a background task of the entry; each
    appliance's entities are added as soon as it has answered.
    """
    household = _Household(hass, entry)
    runtime = household.runtime
    try:
        # Grab HA's shared zeroconf so we don't create competing instances.
        household.zc = await ha_zeroconf.async_get_async_instance(hass)
        # With push updates switched off in the options there is no listener
        # and nothing is registered on the appliances: they are only polled
        # (#104).
        if household.push_enabled:
            listener = MielePushListener(
                our_fab=household.ha_fab,
                group_id=household.group_id,
                group_key=household.group_key,
                host_ip=household.ha_lan_ip,
                port=household.ha_port,
                on_push=household.on_push,
                zeroconf=household.zc,
            )
            household.listener = runtime.listener = listener
            try:
                await listener.bind()
            except OSError as err:
                await _async_teardown(runtime)
                _LOGGER.error(
                    "could not bind push listener on port %d: %s. Another "
                    "program on this host is using the port: free it, or "
                    "switch off 'Push updates' under Configure and reload Liberelie",
                    household.ha_port, err,
                )
                return False
        else:
            _LOGGER.info(
                "push updates are switched off in the options: appliances are polled only"
            )
        runtime.options_unsub = entry.add_update_listener(_async_options_updated)
        # The platforms also subscribe to "appliance added", which is how
        # every appliance's entities arrive.
        await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    except BaseException:
        # A failure or cancellation up to here would leak what setup started:
        # a half-started listener keeps its bound port, and HA's retry then
        # trips over it (issue #2).
        await _async_teardown(runtime)
        raise

    runtime.connect_task = entry.async_create_background_task(
        hass, household.connect(), f"{DOMAIN} connect"
    )
    return True


class _Household:
    """One household's connection to its appliances, built from the entry."""

    def __init__(self, hass: HomeAssistant, entry: MieleLanConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.runtime = entry.runtime_data = MieleLanRuntimeData()
        self.group_id: str = entry.data[CONF_GROUP_ID]
        self.group_key: str = entry.data[CONF_GROUP_KEY]
        self.devices: list[dict[str, Any]] = list(entry.data.get(CONF_DEVICES) or [])
        self.ha_fab: str = entry.data[CONF_HA_FAB]
        self.ha_port: int = entry.data.get(CONF_HA_PORT, DEFAULT_HA_PUSH_PORT)
        self.push_enabled: bool = entry.options.get(CONF_PUSH_UPDATES, True)
        # Bootstrap fab→IP map from the direct-keys setup blob, layered under
        # whatever the user has since set via the options flow (Settings →
        # Configure). mDNS results win over both on collision (a stale cached
        # IP from config-flow time shouldn't beat what the appliance is
        # announcing right now).
        self.static_ips: dict[str, str] = {
            **(entry.data.get(CONF_STATIC_IPS) or {}),
            **(entry.options.get(CONF_STATIC_IPS) or {}),
        }
        # HA's LAN-facing IP on the interface that routes toward the
        # appliances. If we know any appliance IP, route toward it
        # (multi-homed boxes pick the right interface). Otherwise toward a
        # public IP for now; once the mDNS browse has found an appliance,
        # setup routes toward that instead.
        self.route_target = next(iter(self.static_ips.values()), None) or "1.1.1.1"
        self.ha_lan_ip, self.advertise_is_configured = resolve_advertise_ip(
            configured=entry.options.get(CONF_ADVERTISE_ADDRESS),
            detected=detect_lan_ip(self.route_target),
        )
        # Fabs a push may come from while setup is still enrolling.
        self.expected_fabs: set[str] = {
            fab for d in self.devices if (fab := d.get("fabNr") or d.get("fab"))
        } | set(self.static_ips)
        self.zc: Any = None
        self.listener: MielePushListener | None = None
        self._waiting_logged = False

    async def on_push(self, event: PushEvent) -> None:
        runtime = self.runtime
        coord = runtime.coordinators.get(event.peer_fab)
        if coord is not None:
            coord.apply_push(event)
            return
        action, level = _push_unmatched_fab_action(
            self.expected_fabs, runtime.setup_complete, event.peer_fab,
        )
        if action == "setup_in_progress":
            _LOGGER.log(
                level,
                "push for fab %s ignored — setup still in progress, no "
                "coordinator yet (expected: %s)",
                event.peer_fab, sorted(self.expected_fabs),
            )
            return
        watcher = runtime.recovery
        if watcher is not None and watcher.notify_push(event.peer_fab):
            return  # a missed appliance is back; the watcher sets it up
        _LOGGER.log(
            level,
            "push for unknown fab %s — no coordinator (known: %s)",
            event.peer_fab, list(runtime.coordinators.keys()),
        )

    async def connect(self) -> None:
        """Find and enrol the appliances, retrying while nothing can be done.

        Runs as a background task of the entry, so unloading cancels it.
        """
        delays = iter(CONNECT_RETRY_DELAYS)
        delay = 0.0
        while True:
            try:
                if await self._connect_once():
                    return
            except Exception:  # noqa: BLE001 - a background task must not die silently
                if self.runtime.coordinators:
                    _LOGGER.exception("setting up household %s failed", self.group_id)
                    return
                _LOGGER.warning(
                    "setting up household %s failed, retrying",
                    self.group_id, exc_info=True,
                )
            delay = next(delays, delay)
            await asyncio.sleep(delay)

    async def _connect_once(self) -> bool:
        """One attempt. False if there is nothing to enrol yet (try again)."""
        hass = self.hass
        entry = self.entry
        runtime = self.runtime
        group_id = self.group_id
        group_key = self.group_key
        devices = self.devices

        # mDNS browse BEFORE advertising our listener. Otherwise it would
        # advertise with the household group and we'd "discover" ourselves
        # as a phantom appliance.
        _LOGGER.info(
            "browsing LAN for household %s (cloud devices listed: %d)",
            group_id, len(devices),
        )
        # Static IPs that cover all known devices need only a short browse.
        known_fabs = {fab for d in devices if (fab := d.get("fabNr") or d.get("fab"))}
        browse_timeout = 1.5 if known_fabs and known_fabs.issubset(self.static_ips) else 3.0
        mdns_results = await mdns_discover_household(
            group_id_hex=group_id,
            group_key_hex=group_key,
            timeout=browse_timeout,
            zeroconf=self.zc,
            exclude_ha_fab=self.ha_fab,
            exclude_ip=self.ha_lan_ip,
            exclude_ip_is_configured=self.advertise_is_configured,
        )
        mdns_static = {r["fabNr"]: r["host"] for r in mdns_results if r.get("fabNr")}
        advertise_source = (
            "configured via advertise address option" if self.advertise_is_configured
            else f"auto-detected, routing toward {self.route_target}"
        )
        if not self.advertise_is_configured and not self.static_ips:
            # The public-IP route above picks the default route's interface. On a
            # host with several networks the appliances can sit on another one,
            # and then they cannot reach the address we advertise. Route toward
            # an appliance that just answered instead. Our own listener is not
            # advertised yet; the browse excluded the first guess, and the
            # `ha_fab` and device-type checks there catch our advertisement at
            # any address.
            toward = detect_lan_ip_toward(mdns_static.values())
            if toward:
                self.ha_lan_ip = toward
                advertise_source = "auto-detected, routing toward the appliances mDNS found"
        if mdns_static:
            _LOGGER.info("mDNS resolved %d fab→IP mapping(s): %s",
                         len(mdns_static), mdns_static)
        merged_static_ips = {**self.static_ips, **mdns_static}
        devices, adopted = _merge_mdns_adoptions(devices, mdns_results)
        if adopted:
            # The cloud device list is frozen at config-entry creation (issue #37)
            # and can be missing an appliance the cloud never returned — an empty
            # list on an `au` account whose appliances the Miele app shows fine,
            # or a partial list missing one of several appliances. mDNS is
            # authoritative for what is actually on the LAN, so union it in.
            _LOGGER.info(
                "mDNS confirmed %d appliance(s) not in the entry's device list "
                "(%s) — adopting for this setup run",
                len(adopted), ", ".join(d["fabNr"] for d in adopted),
            )
        # An address entered for an appliance neither the cloud nor mDNS knows is
        # the only way to reach it. After the mDNS adoptions, so a fab found both
        # ways keeps the device type its announcement gave.
        devices, pinned = _merge_mdns_adoptions(
            devices, [{"fabNr": fab} for fab in self.static_ips]
        )
        if pinned:
            _LOGGER.info(
                "%d appliance(s) with a static IP not in the entry's device list "
                "(%s) — adding them for this setup run",
                len(pinned), ", ".join(d["fabNr"] for d in pinned),
            )

        if not devices:
            # No source knows of an appliance. Distinguish "no Miele appliances
            # here" from "appliances here, but in a different household". They
            # look identical in the log otherwise, and the second one sends
            # people hunting for an mDNS fault they don't have.
            lan_groups = await mdns_household_ids(timeout=4.0, zeroconf=self.zc)
            others = sorted(lan_groups - {group_id.upper()})
            if others:
                _LOGGER.error(
                    "household %s has no appliances, but this LAN has Miele "
                    "appliance(s) in household %s. Your appliances are commissioned "
                    "into a group your Miele account does not currently own, so the "
                    "cloud cannot hand over its key. Re-pair them in the Miele app "
                    "so they join the account's current household, or set the "
                    "integration up with 'Paste household credentials' if you can "
                    "obtain the GroupKey for %s.",
                    group_id, ", ".join(others), others[0],
                )
                return True
            # Nothing answered at all: at startup the appliance or the network
            # may simply not be up yet (#108), so keep trying.
            _LOGGER.log(
                logging.DEBUG if self._waiting_logged else logging.WARNING,
                "household %s has no appliances yet — the cloud listed none "
                "and no Miele appliance answered mDNS on this LAN. Check that Home "
                "Assistant shares a broadcast domain with the appliances (see the "
                "mDNS notes in the README).",
                group_id,
            )
            self._waiting_logged = True
            return False

        self.expected_fabs.update(
            fab for d in devices if (fab := d.get("fabNr") or d.get("fab"))
        )

        listener = self.listener
        if listener is not None:
            _LOGGER.info(
                "push listener will advertise %s (%s)", self.ha_lan_ip, advertise_source
            )
            await listener.advertise(self.ha_lan_ip)

        resolver = DeviceIpResolver(static=merged_static_ips)
        enrollment_result = await enroll_all(
            devices,
            group_id_hex=group_id,
            group_key_hex=group_key,
            ha_fab=self.ha_fab,
            ha_hostname=listener.hostname if listener else "",
            ha_port=self.ha_port,
            resolver=resolver,
            session=async_get_clientsession(hass),
            push=self.push_enabled,
        )
        enrolled = enrollment_result.enrolled

        # Kept outside the entry's runtime data on purpose: removing the entry
        # unloads it first, and async_remove_entry still needs to know where the
        # appliances are. mDNS households have no stored address otherwise.
        # Merged, not replaced: an appliance that is asleep during a reload still
        # holds the registration from the setup before.
        hass.data.setdefault(DATA_ENROLLED_HOSTS, {}).setdefault(entry.entry_id, {}).update(
            {ed.fab: ed.host_ip for ed in enrolled}
        )

        # One appliance failing its first refresh (a flaky dryer answering
        # 404 or timing out) or being slow must not hold up or take down the
        # others: each is added as soon as it has data, and a failed one is left
        # out like an appliance that could not be enrolled, for the recovery
        # watcher below to bring back.
        results = await asyncio.gather(
            *(self._add_appliance(ed) for ed in enrolled)
        )
        refresh_failed = [r for r in results if r is not None]
        # Keep the enrollment order, whatever order the refreshes finished in.
        runtime.coordinators = {
            ed.fab: runtime.coordinators[ed.fab]
            for ed in enrolled if ed.fab in runtime.coordinators
        }
        runtime.setup_complete = True

        failed = enrollment_result.failed + refresh_failed
        line = summary_line(len(runtime.coordinators), failed)
        _LOGGER.log(logging.WARNING if failed else logging.INFO, line)
        # Earlier versions listed every appliance in one issue, which was deleted
        # and created again whenever that list changed.
        ir.async_delete_issue(hass, DOMAIN, f"{LEGACY_ISSUE_ID_PREFIX}{entry.entry_id}")
        device_types = {d.get("fabNr") or d.get("fab"): d.get("deviceType") for d in devices}
        for f in failed:
            # An issue raised before the fab number was hashed has it in its id.
            ir.async_delete_issue(hass, DOMAIN, issue_ids(entry.entry_id, f.fab)[1])
            name = registered_appliance_name(hass, entry.entry_id, f.fab)
            if f.transient and name is not None:
                # Set up before: its device stays, with its entities unavailable
                # until it answers, which is how Home Assistant shows a device it
                # cannot reach. There is nothing for the user to fix, so no issue;
                # one raised earlier is left as it is. The watcher brings it back.
                continue
            ir.async_create_issue(
                hass,
                DOMAIN,
                issue_id(entry.entry_id, f.fab),
                is_fixable=False,
                severity=ir.IssueSeverity.WARNING,
                translation_key=(
                    "appliance_unreachable" if f.transient else "appliance_not_set_up"
                ),
                translation_placeholders=issue_translation_placeholders(
                    f, name or model_label(device_types.get(f.fab)),
                ),
            )
        # Only an appliance that set up is known to be fine again.
        for fab in runtime.coordinators:
            for stale in issue_ids(entry.entry_id, fab):
                ir.async_delete_issue(hass, DOMAIN, stale)

        # The stale-subscription sweep only tidies up after other installs, and
        # nothing depends on it. Appliances left out after a failed first
        # refresh are skipped: they just failed to answer, and the next setup
        # sweeps them.
        async def _cleanup_all() -> None:
            await asyncio.gather(
                *(self._cleanup(ed) for ed in enrolled if ed.fab in runtime.coordinators)
            )

        entry.async_create_background_task(
            hass, _cleanup_all(), f"{DOMAIN} stale-subscription cleanup"
        )

        # An appliance in another household can't be told apart from one that is
        # off, so look for other households on the LAN and say so once. In the
        # background: it is a 4 s browse that only adds a hint. Appliances whose
        # first refresh failed answered a signed request, so they are ours.
        if enrollment_result.failed:
            entry.async_create_background_task(
                hass,
                _hint_other_households(
                    group_id=group_id,
                    unenrolled=[f.fab for f in enrollment_result.failed],
                    zeroconf=self.zc,
                ),
                f"{DOMAIN} household check",
            )

        # Appliances setup could not enrol (off, asleep, flaky Wi-Fi) are set up
        # in place once they are reachable: `_add_missed` enrols that one
        # appliance and the platforms add its entities. A reload would take every
        # other appliance unavailable and enrol each one again.
        missing = self.expected_fabs - set(runtime.coordinators)
        if missing:
            # Where each missed appliance was last seen: configured statically,
            # found by this setup's mDNS browse, or enrolled by an earlier setup
            # (or by this one, for an appliance whose first refresh failed).
            known_addresses = {
                **hass.data.get(DATA_ENROLLED_HOSTS, {}).get(entry.entry_id, {}),
                **merged_static_ips,
            }
            watcher = MissedApplianceWatcher(
                missing_fabs=missing,
                # Only working appliances: a missed one's announcements must count.
                enrolled_ips={
                    ed.host_ip for ed in enrolled if ed.fab in runtime.coordinators
                },
                known_addresses={
                    fab: ip for fab, ip in known_addresses.items() if fab in missing
                },
                group_id=group_id,
                exclude_ha_fab=self.ha_fab,
                # Quiet: an appliance that stays off fails this every check, and
                # its unavailable entities already say so (like #102 for polls).
                probe=lambda ip: signed_get_fabs(
                    ip=ip, group_id_hex=group_id, group_key_hex=group_key,
                    failure_level=logging.DEBUG,
                ),
                add=self._add_missed,
                zeroconf=self.zc,
                create_task=lambda coro, name: entry.async_create_background_task(
                    hass, coro, name
                ),
                # With nothing working yet, look again soon: the household is
                # probably still coming up (HA used to retry setup itself).
                first_checks=() if runtime.coordinators else FIRST_CHECKS,
            )
            runtime.recovery = watcher
            await watcher.async_start()
        return True

    async def _cleanup(self, ed: EnrolledDevice) -> None:
        """Tidy up stale subscriptions from prior HA installs / fabs. The Miele
        firmware never re-uses slot numbers, so leftover subs from an old
        ha_fab keep accumulating until something deletes them. Swept on every
        setup so reload-recovery is automatic."""
        try:
            n = await cleanup_stale_subscriptions(
                host_ip=ed.host_ip, fab=ed.fab,
                group_id_hex=self.group_id, group_key_hex=self.group_key,
                our_ha_fab=self.ha_fab,
                remove_ours=not self.push_enabled,
            )
            if n:
                _LOGGER.info(
                    "[%s] removed %d stale subscription slot(s) at setup", ed.fab, n
                )
        except Exception as err:  # noqa: BLE001
            _LOGGER.debug("[%s] stale-sub cleanup at setup failed: %s", ed.fab, err)

    async def _build_appliance(
        self, ed: EnrolledDevice, *, require_ident: bool
    ) -> str | None:
        """Give an enrolled appliance a client and coordinator and announce it
        to the platforms. Returns why it could not be done, or None; on
        failure nothing is registered and its client is closed."""
        client = MieleLanClient.from_hex(
            host=ed.host_ip,
            group_id_hex=self.group_id,
            group_key_hex=self.group_key,
            route=ed.fab,
            session=async_get_clientsession(self.hass),
        )
        await client.__aenter__()
        try:
            coord = MieleLanCoordinator(
                self.hass, self.entry, client, fab=ed.fab, enrollment=ed
            )
            await coord.async_late_first_refresh()
            if not coord.last_update_success:
                reason = f"first refresh failed: {coord.last_exception}"
            else:
                # Entities gated on ident fields (hood fan, hood filters,
                # extractor speed) are created once, so give a transient
                # /Ident failure a bounded chance to heal first.
                await coord.async_ensure_ident_ready()
                reason = None
                if require_ident and not coord.ident_ready:
                    reason = "first refresh left /Ident empty"
        except Exception as err:  # noqa: BLE001 - one appliance must not stop the rest
            reason = f"first refresh failed: {err}"
        except BaseException:
            await _close_client(ed.fab, client)
            raise
        if reason is not None:
            await _close_client(ed.fab, client)
            return reason
        self.runtime.clients.append(client)
        self.runtime.coordinators[ed.fab] = coord
        async_dispatcher_send(
            self.hass, appliance_added_signal(self.entry.entry_id), coord
        )
        return None

    async def _add_appliance(self, ed: EnrolledDevice) -> FailedDevice | None:
        reason = await self._build_appliance(ed, require_ident=False)
        if reason is None:
            return None
        _LOGGER.warning("[%s] leaving it out: %s", ed.fab, reason)
        # Its key worked a moment ago during enrollment, so this is the
        # appliance or its connection, not its setup.
        return FailedDevice(fab=ed.fab, reason=reason, transient=True)

    async def _add_missed(self, fab: str, addresses: list[str]) -> str | None:
        """Set up one appliance setup missed, leaving the others alone.

        Tries `addresses` in order, then one mDNS browse; only an address
        whose signed `GET /Devices` lists the fab is used. Returns the
        address it was set up at, or None with nothing registered and its
        client closed.
        """
        session = async_get_clientsession(self.hass)
        listener = self.listener

        async def _enroll(ip: str) -> EnrolledDevice | None:
            result = await enroll_device(
                fab=fab,
                host_ip=ip,
                group_id_hex=self.group_id,
                group_key_hex=self.group_key,
                ha_fab=self.ha_fab,
                ha_hostname=listener.hostname if listener else "",
                ha_port=self.ha_port,
                session=session,
                push=self.push_enabled,
            )
            return result if isinstance(result, EnrolledDevice) else None

        ed: EnrolledDevice | None = None
        for ip in dict.fromkeys(addresses):
            if ed := await _enroll(ip):
                break
        if ed is None:
            found = await mdns_discover_household(
                group_id_hex=self.group_id,
                group_key_hex=self.group_key,
                timeout=4.0,
                zeroconf=self.zc,
                exclude_ha_fab=self.ha_fab,
                exclude_ip=self.ha_lan_ip,
                exclude_ip_is_configured=self.advertise_is_configured,
            )
            ip = next((r["host"] for r in found if r.get("fabNr") == fab), None)
            if ip is None or ip in addresses or not (ed := await _enroll(ip)):
                _LOGGER.debug("[%s] no address answered for it", fab)
                return None

        reason = await self._build_appliance(ed, require_ident=True)
        if reason is not None:
            _LOGGER.debug("[%s] %s", fab, reason)
            return None
        self.hass.data.setdefault(DATA_ENROLLED_HOSTS, {}).setdefault(
            self.entry.entry_id, {}
        )[fab] = ed.host_ip
        for stale in issue_ids(self.entry.entry_id, fab):
            ir.async_delete_issue(self.hass, DOMAIN, stale)
        self.entry.async_create_background_task(
            self.hass, self._cleanup(ed), f"{DOMAIN} stale-subscription cleanup {fab}"
        )
        return ed.host_ip


async def _hint_other_households(
    *,
    group_id: str,
    unenrolled: list[str],
    zeroconf: Any,
) -> None:
    """Log once when appliances could not be enrolled and this LAN has Miele
    appliances in another household.

    An appliance commissioned into another household fails its signed request,
    so nothing identifies it by fab, and its mDNS hostname comes from its
    Wi-Fi MAC, not the fab. That rules out naming the cause per appliance, but
    the household IDs on the LAN still tell the user where to look. Like the
    hint setup gives when the cloud lists no appliances. Best effort: it only
    adds a hint, so a failed browse is not worth more than a debug line.
    """
    try:
        lan_groups = await mdns_household_ids(timeout=4.0, zeroconf=zeroconf)
    except Exception as err:  # noqa: BLE001 - a hint must never break anything
        _LOGGER.debug("household check after failed enrollment failed: %s", err)
        return
    others = sorted(lan_groups - {group_id.upper()})
    if not others:
        return
    _LOGGER.warning(
        "%d appliance(s) could not be set up (%s), and this LAN has Miele "
        "appliance(s) in household %s, which is not this entry's household "
        "%s. If one of them is yours, it is commissioned into a household "
        "whose key this entry doesn't have. Re-pair it in the Miele app so it "
        "joins the account's current household, or set it up with 'Paste "
        "household credentials' if you can obtain the GroupKey for that "
        "household.",
        len(unenrolled), ", ".join(unenrolled), ", ".join(others), group_id.upper(),
    )


def registered_appliance_name(
    hass: HomeAssistant, entry_id: str, fab: str
) -> str | None:
    """The name Home Assistant shows for this appliance's device (the user's
    own name first), or None if this entry has never set it up.

    Looks only at this entry's devices: an identifier is unique within a
    config entry, not across them, and the registry's lookup by identifier
    alone is deprecated for that reason.
    """
    registry = dr.async_get(hass)
    for device in dr.async_entries_for_config_entry(registry, entry_id):
        if (DOMAIN, fab) in device.identifiers:
            return device.name_by_user or device.name
    return None


async def _async_options_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Options flow changed the static-IP map — reload so it takes effect."""
    await hass.config_entries.async_reload(entry.entry_id)


async def _close_client(fab: str, client: MieleLanClient) -> None:
    try:
        await client.__aexit__(None, None, None)
    except Exception as err:  # noqa: BLE001
        _LOGGER.debug("[%s] client close raised: %s", fab, err)


async def _async_cancel_connect(runtime: MieleLanRuntimeData) -> None:
    """Cancel the background connect and wait until it has released what it
    opened."""
    if runtime.connect_task is not None:
        task, runtime.connect_task = runtime.connect_task, None
        task.cancel()
        await asyncio.wait([task])


async def _async_teardown(runtime: MieleLanRuntimeData) -> None:
    """Release what setup started, for unload and for a setup that fails
    part way.

    Each field is cleared before it is released, so a second call does
    nothing, and a failing step is logged without stopping the ones after it.
    """
    await _async_cancel_connect(runtime)
    if runtime.options_unsub is not None:
        options_unsub, runtime.options_unsub = runtime.options_unsub, None
        try:
            options_unsub()
        except Exception as err:  # noqa: BLE001
            _LOGGER.debug("options listener removal raised (ignored): %s", err)
    if runtime.recovery is not None:
        watcher, runtime.recovery = runtime.recovery, None
        try:
            await watcher.async_stop()
        except Exception as err:  # noqa: BLE001
            _LOGGER.debug("recovery watcher stop raised (ignored): %s", err)
    if runtime.listener is not None:
        listener, runtime.listener = runtime.listener, None
        try:
            await listener.stop()
        except Exception as err:  # noqa: BLE001
            _LOGGER.debug("listener stop raised (ignored): %s", err)
    while runtime.clients:
        client = runtime.clients.pop(0)
        try:
            await client.__aexit__(None, None, None)
        except Exception as err:  # noqa: BLE001
            _LOGGER.debug("client close raised (ignored): %s", err)


async def async_unload_entry(hass: HomeAssistant, entry: MieleLanConfigEntry) -> bool:
    """Unload a config entry."""
    # First, so an appliance being added is cancelled and adds no entities to
    # platforms that are unloading.
    await _async_cancel_connect(entry.runtime_data)
    if entry.runtime_data.recovery is not None:
        await entry.runtime_data.recovery.async_stop()
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if not unload_ok:
        return False
    async_remove_services(hass)
    await _async_teardown(entry.runtime_data)
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Called when the user *removes* (not just unloads) the entry.

    We tidy up after ourselves by deleting our `/Subscriptions/` slots on
    every appliance and disabling our SuperVision peer entry. Best-effort —
    failures are logged but never block removal.
    """
    enrolled_hosts = hass.data.get(DATA_ENROLLED_HOSTS, {}).pop(entry.entry_id, {})
    ir.async_delete_issue(hass, DOMAIN, f"{LEGACY_ISSUE_ID_PREFIX}{entry.entry_id}")
    known_fabs = {
        d.get("fabNr") or d.get("fab") for d in entry.data.get(CONF_DEVICES) or []
    } | set(enrolled_hosts) | set(entry.options.get(CONF_STATIC_IPS) or {})
    for fab in sorted(f for f in known_fabs if f):
        for stale in issue_ids(entry.entry_id, fab):
            ir.async_delete_issue(hass, DOMAIN, stale)
    if entry.data.get("flow_kind") != "cloud":
        return
    group_id = entry.data.get(CONF_GROUP_ID)
    group_key = entry.data.get(CONF_GROUP_KEY)
    ha_fab = entry.data.get(CONF_HA_FAB)
    # Where the appliances were when this run last enrolled them wins over a
    # configured address; an entry that never loaded in this run only has
    # the configured ones.
    hosts = {
        **(entry.data.get(CONF_STATIC_IPS) or {}),
        **(entry.options.get(CONF_STATIC_IPS) or {}),
        **enrolled_hosts,
    }
    if not (group_id and group_key and ha_fab and hosts):
        return
    await asyncio.gather(
        *(
            cleanup_stale_subscriptions(
                host_ip=ip, fab=fab,
                group_id_hex=group_id, group_key_hex=group_key,
                our_ha_fab=ha_fab, only_ours=True,
            )
            for fab, ip in hosts.items()
        )
    )
