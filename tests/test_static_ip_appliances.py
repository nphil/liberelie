"""An appliance the user gave a static IP is set up even when neither the
cloud list nor mDNS knows it.

The options flow offers `fabNr=IP` lines for appliances it does not list, but
setup only enrolled the cloud list and mDNS finds, so such an address was
never used: an entry with an empty cloud list and mDNS blocked gave up with
"has no appliances".
"""
import asyncio
import logging
from types import MappingProxyType


import custom_components.liberelie as liberelie
from custom_components.liberelie.enrollment_report import issue_id
from custom_components.liberelie import enrollment
from custom_components.liberelie.enrollment import EnrolledDevice
from custom_components.liberelie.enrollment_report import FailedDevice
from tests.support import setup_connected

LISTED = "000100000001"
STATIC = "000100000002"
LISTED_IP = "192.0.2.1"
STATIC_IP = "192.0.2.2"
MDNS_IP = "192.0.2.9"


class _Listener:
    hostname = "Miele-fake.local."
    started: list["_Listener"] = []
    stopped: list["_Listener"] = []
    advertised: list[str] = []
    start_error: BaseException | None = None

    def __init__(self, **kwargs) -> None:
        pass

    async def bind(self) -> None:
        if _Listener.start_error is not None:
            raise _Listener.start_error
        _Listener.started.append(self)

    async def advertise(self, host_ip: str) -> None:
        _Listener.advertised.append(host_ip)

    async def stop(self) -> None:
        _Listener.stopped.append(self)


class _Client:
    closed: list[str] = []

    def __init__(self, host: str) -> None:
        self.host = host

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        _Client.closed.append(self.host)


class _Coordinator:
    def __init__(self, hass, entry, client, *, fab, enrollment) -> None:
        self.fab = fab

    last_update_success = True

    async def async_late_first_refresh(self) -> None:
        return None

    async def async_ensure_ident_ready(self) -> None:
        return None


class _Watcher:
    created: list[dict] = []

    def __init__(self, *, missing_fabs, known_addresses, first_checks, **kwargs) -> None:
        _Watcher.created.append({
            "missing_fabs": set(missing_fabs),
            "known_addresses": dict(known_addresses),
            "first_checks": first_checks,
        })

    async def async_start(self) -> None:
        return None

    async def async_stop(self) -> None:
        return None


class _ConfigEntries:
    async def async_forward_entry_setups(self, entry, platforms) -> None:
        return None


class _Hass:
    def __init__(self) -> None:
        self.data: dict = {}
        self.config_entries = _ConfigEntries()


class _Entry:
    entry_id = "entry1"

    def __init__(self, devices: list[str], static_ips: dict[str, str]) -> None:
        self.data = {
            "group_id": "0123456789ABCDEF",
            "group_key": "00" * 64,
            "devices": [{"fabNr": fab, "deviceType": 1, "deviceName": ""} for fab in devices],
            "ha_fab": "000999000001",
        }
        self.options = MappingProxyType(
            {"advertise_address": "192.0.2.200", "static_ips": static_ips}
        )

    def add_update_listener(self, cb):
        return lambda: None

    def async_create_background_task(self, hass, coro, name):
        return asyncio.get_running_loop().create_task(coro)


class _Setup:
    """`_setup_cloud` with the real worklist and `enroll_all`; only the
    network edges are faked. `answers` is the set of (fab, ip) pairs whose
    enrollment succeeds."""

    def __init__(self, monkeypatch, *, answers: set[tuple[str, str]], mdns: list[dict] = ()) -> None:
        self.enrolled_at: list[tuple[str, str]] = []
        self.worklists: list[list[dict]] = []
        self.issues: list[dict] = []
        setup = self

        async def _zc(hass):
            return object()

        async def _discover(**kwargs):
            return list(mdns)

        async def _household_ids(**kwargs):
            return set()

        real_enroll_all = enrollment.enroll_all

        async def _enroll_all(devices, **kwargs):
            setup.worklists.append([dict(d) for d in devices])
            return await real_enroll_all(devices, **kwargs)

        async def _enroll_device(*, fab, host_ip, **kwargs):
            setup.enrolled_at.append((fab, host_ip))
            if (fab, host_ip) in answers:
                return EnrolledDevice(
                    fab=fab, host_ip=host_ip, route=fab, supervision_ok=False,
                    subscriptions_ok=["/State/"], enrolled_at=0.0,
                )
            return FailedDevice(fab=fab, reason="no answer", transient=True)

        async def _cleanup(**kwargs):
            return 0

        monkeypatch.setattr(liberelie.ha_zeroconf, "async_get_async_instance", _zc)
        monkeypatch.setattr(liberelie, "mdns_discover_household", _discover)
        monkeypatch.setattr(liberelie, "mdns_household_ids", _household_ids)
        monkeypatch.setattr(liberelie, "enroll_all", _enroll_all)
        monkeypatch.setattr(enrollment, "enroll_device", _enroll_device)
        monkeypatch.setattr(liberelie, "cleanup_stale_subscriptions", _cleanup)
        monkeypatch.setattr(liberelie, "MielePushListener", _Listener)
        monkeypatch.setattr(liberelie, "MieleLanCoordinator", _Coordinator)
        monkeypatch.setattr(liberelie, "MissedApplianceWatcher", _Watcher)
        monkeypatch.setattr(liberelie, "async_get_clientsession", lambda hass: None)
        monkeypatch.setattr(
            liberelie.MieleLanClient, "from_hex",
            classmethod(lambda cls, *, host, **kwargs: _Client(host)),
        )
        monkeypatch.setattr(
            liberelie.ir, "async_create_issue",
            lambda hass, domain, issue_id, **kwargs: setup.issues.append(
                {"issue_id": issue_id, **kwargs}
            ),
        )
        monkeypatch.setattr(liberelie.ir, "async_delete_issue", lambda hass, domain, issue_id: None)
        monkeypatch.setattr(
            liberelie, "registered_appliance_name", lambda hass, entry_id, fab: None
        )
        _Listener.started.clear()
        _Listener.advertised.clear()
        _Listener.stopped.clear()
        _Listener.start_error = None
        _Client.closed.clear()
        _Watcher.created.clear()

    async def run(self, entry: _Entry):
        result = await setup_connected(_Hass(), entry)
        await asyncio.sleep(0)  # let the background tasks run
        return result


def test_static_only_appliance_is_set_up_at_its_address(monkeypatch, caplog) -> None:
    setup = _Setup(monkeypatch, answers={(STATIC, STATIC_IP)})
    entry = _Entry(devices=[], static_ips={STATIC: STATIC_IP})

    with caplog.at_level(logging.INFO, logger=liberelie.__name__):
        assert asyncio.run(setup.run(entry)) is True

    assert setup.worklists == [[{"fabNr": STATIC, "deviceType": 0, "deviceName": ""}]]
    assert setup.enrolled_at == [(STATIC, STATIC_IP)]
    assert list(entry.runtime_data.coordinators) == [STATIC]
    assert "has no appliances" not in caplog.text
    naming = [
        r for r in caplog.records
        if r.levelno == logging.INFO and STATIC in r.getMessage()
        and "static IP" in r.getMessage()
    ]
    assert len(naming) == 1


def test_static_only_appliance_that_does_not_answer_is_left_to_the_watcher(monkeypatch) -> None:
    setup = _Setup(monkeypatch, answers=set())
    entry = _Entry(devices=[], static_ips={STATIC: STATIC_IP})

    assert asyncio.run(setup.run(entry)) is True

    assert setup.enrolled_at == [(STATIC, STATIC_IP)]
    assert entry.runtime_data.coordinators == {}
    assert entry.runtime_data.clients == []
    assert [w["missing_fabs"] for w in _Watcher.created] == [{STATIC}]
    assert _Watcher.created[0]["first_checks"] == liberelie.FIRST_CHECKS


def test_no_appliance_answering_at_startup_is_retried(monkeypatch) -> None:
    setup = _Setup(monkeypatch, answers=set())
    monkeypatch.setattr(liberelie, "CONNECT_RETRY_DELAYS", (0.0,))
    browses: list[int] = []

    async def _discover(**kwargs):
        browses.append(1)
        return []

    monkeypatch.setattr(liberelie, "mdns_discover_household", _discover)
    entry = _Entry(devices=[], static_ips={})

    async def _main() -> None:
        assert await liberelie._setup_cloud(_Hass(), entry) is True
        connect = entry.runtime_data.connect_task
        async with asyncio.timeout(5):
            while len(browses) < 3:
                await asyncio.sleep(0)
        assert not connect.done()
        await liberelie._async_teardown(entry.runtime_data)
        assert connect.cancelled()

    asyncio.run(_main())

    assert setup.enrolled_at == []
    assert _Listener.advertised == []
    assert _Listener.stopped == _Listener.started


def test_appliances_of_another_household_are_an_error_and_not_retried(
    monkeypatch, caplog,
) -> None:
    setup = _Setup(monkeypatch, answers=set())

    async def _other_household(**kwargs):
        return {"FEDCBA9876543210"}

    monkeypatch.setattr(liberelie, "mdns_household_ids", _other_household)
    entry = _Entry(devices=[], static_ips={})

    assert asyncio.run(setup.run(entry)) is True

    assert "in household FEDCBA9876543210" in caplog.text
    assert setup.enrolled_at == []
    assert _Listener.advertised == []


def test_listed_and_static_only_appliances_are_both_set_up(monkeypatch) -> None:
    setup = _Setup(monkeypatch, answers={(LISTED, LISTED_IP), (STATIC, STATIC_IP)})
    entry = _Entry(devices=[LISTED], static_ips={LISTED: LISTED_IP, STATIC: STATIC_IP})

    assert asyncio.run(setup.run(entry)) is True

    assert sorted(setup.enrolled_at) == [(LISTED, LISTED_IP), (STATIC, STATIC_IP)]
    assert sorted(entry.runtime_data.coordinators) == [LISTED, STATIC]
    assert _Watcher.created == []


def test_static_only_appliance_that_fails_gets_an_issue_and_is_watched(monkeypatch) -> None:
    setup = _Setup(monkeypatch, answers={(LISTED, LISTED_IP)})
    entry = _Entry(devices=[LISTED], static_ips={LISTED: LISTED_IP, STATIC: STATIC_IP})

    assert asyncio.run(setup.run(entry)) is True

    assert list(entry.runtime_data.coordinators) == [LISTED]
    assert [i["issue_id"] for i in setup.issues] == [issue_id("entry1", STATIC)]
    assert setup.issues[0]["translation_key"] in ("appliance_not_set_up", "appliance_unreachable")
    assert len(_Watcher.created) == 1
    assert _Watcher.created[0]["missing_fabs"] == {STATIC}
    assert STATIC_IP in _Watcher.created[0]["known_addresses"].values()


def test_static_fab_already_listed_or_found_by_mdns_is_not_added_twice(monkeypatch) -> None:
    mdns = [{"fabNr": STATIC, "deviceType": 7, "deviceName": "", "host": MDNS_IP}]
    setup = _Setup(monkeypatch, answers={(LISTED, LISTED_IP), (STATIC, MDNS_IP)}, mdns=mdns)
    entry = _Entry(devices=[LISTED], static_ips={LISTED: LISTED_IP, STATIC: STATIC_IP})

    assert asyncio.run(setup.run(entry)) is True

    assert setup.worklists == [[
        {"fabNr": LISTED, "deviceType": 1, "deviceName": ""},
        {"fabNr": STATIC, "deviceType": 7, "deviceName": ""},
    ]]
    # mDNS wins over the static address for the same fab.
    assert sorted(setup.enrolled_at) == [(LISTED, LISTED_IP), (STATIC, MDNS_IP)]


def test_merge_does_not_duplicate_a_listed_fab() -> None:
    devices = [{"fabNr": LISTED, "deviceType": 1, "deviceName": "Oven"}]

    merged, added = liberelie._merge_mdns_adoptions(
        devices, [{"fabNr": LISTED}, {"fabNr": STATIC}]
    )

    assert added == [{"fabNr": STATIC, "deviceType": 0, "deviceName": ""}]
    assert merged == devices + added
