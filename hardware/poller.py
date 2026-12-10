"""Background HTTP poller for /api/arrivals with exponential backoff and 90s staleness guard."""

from __future__ import annotations

from collections.abc import Callable
import json
import logging
import threading
import time
import urllib.error
import urllib.request

from hardware.config import StationFeed, StationId, TrainArrival

logger = logging.getLogger(__name__)

VALID_STATION_IDS: tuple[StationId, ...] = ('A30', '130', 'D18')


def _parse_arrival_list(raw_list: object) -> tuple[TrainArrival, ...]:
    if not isinstance(raw_list, list):
        return ()
    parsed: list[TrainArrival] = []
    for entry in raw_list:
        if not isinstance(entry, dict):
            continue
        route = str(entry.get('route', '?'))
        destination = str(entry.get('destination', ''))
        minutes_raw = entry.get('minutes')
        arrival_raw = entry.get('arrivalTime', 0)
        if isinstance(minutes_raw, bool) or not isinstance(minutes_raw, (int, float)):
            continue
        arrival_time = int(arrival_raw) if isinstance(arrival_raw, (int, float)) else 0
        parsed.append(
            TrainArrival(
                route=route,
                destination=destination,
                minutes=max(0, int(minutes_raw)),
                arrival_time=arrival_time,
            )
        )
    return tuple(parsed)


def parse_arrivals_payload(raw_bytes: bytes) -> dict[StationId, StationFeed]:
    """Parse /api/arrivals JSON payload into typed StationFeed objects."""
    payload = json.loads(raw_bytes.decode('utf-8'))
    if not isinstance(payload, dict) or not isinstance(payload.get('stations'), dict):
        raise ValueError('Invalid arrivals payload: missing stations object')

    raw_stations = payload['stations']
    parsed: dict[StationId, StationFeed] = {}
    for station_id in VALID_STATION_IDS:
        entry = raw_stations.get(station_id)
        if not isinstance(entry, dict):
            continue
        parsed[station_id] = StationFeed(
            station_id=station_id,
            name=str(entry.get('name', station_id)),
            uptown=_parse_arrival_list(entry.get('uptown')),
            downtown=_parse_arrival_list(entry.get('downtown')),
        )
    return parsed


def default_http_fetch(url: str, timeout_sec: float) -> bytes:
    with urllib.request.urlopen(url, timeout=timeout_sec) as response:
        status = getattr(response, 'status', 200)
        if status < 200 or status >= 300:
            raise urllib.error.HTTPError(url, status, f'HTTP {status}', response.headers, None)
        return bytes(response.read())


class ArrivalsPoller:
    """Thread-safe poller tracking monotonic freshness and exponential retry backoff."""

    def __init__(
        self,
        api_url: str,
        poll_interval_sec: float = 15.0,
        http_timeout_sec: float = 5.0,
        stale_threshold_sec: float = 90.0,
        fetcher: Callable[[str, float], bytes] = default_http_fetch,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._api_url = api_url
        self._poll_interval_sec = poll_interval_sec
        self._http_timeout_sec = http_timeout_sec
        self._stale_threshold_sec = stale_threshold_sec
        self._fetcher = fetcher
        self._clock = clock

        self._lock = threading.Lock()
        self._stop_event = threading.Event()
        self._thread: threading.Thread | None = None
        self._stations: dict[StationId, StationFeed] | None = None
        self._last_success_monotonic: float | None = None
        self._consecutive_failures = 0

    def compute_backoff_sec(self, failures: int) -> float:
        if failures <= 0:
            return self._poll_interval_sec
        delay = 2.0 * (2 ** (failures - 1))
        return float(min(self._poll_interval_sec, delay))

    def poll_once(self) -> float:
        """Fetch /api/arrivals once and return the wait interval before the next poll."""
        try:
            raw_bytes = self._fetcher(self._api_url, self._http_timeout_sec)
            stations = parse_arrivals_payload(raw_bytes)
        except Exception as exc:  # noqa: BLE001 - network/JSON resilience in long-running daemon
            with self._lock:
                self._consecutive_failures += 1
                failures = self._consecutive_failures
            wait_sec = self.compute_backoff_sec(failures)
            logger.warning(
                'Arrivals poll failed (%s); consecutive_failures=%d next_retry=%.1fs',
                exc,
                failures,
                wait_sec,
            )
            return wait_sec

        now_mono = self._clock()
        with self._lock:
            self._stations = stations
            self._last_success_monotonic = now_mono
            self._consecutive_failures = 0
        return self._poll_interval_sec

    def get_snapshot(
        self, now_monotonic: float | None = None
    ) -> tuple[dict[StationId, StationFeed] | None, str | None]:
        """Return (stations, status_override), enforcing the 90s FEED OFFLINE threshold."""
        now = self._clock() if now_monotonic is None else now_monotonic
        with self._lock:
            if self._last_success_monotonic is None:
                status = 'CONNECTING' if self._consecutive_failures == 0 else 'FEED OFFLINE'
                return None, status
            if now - self._last_success_monotonic > self._stale_threshold_sec:
                return None, 'FEED OFFLINE'
            return dict(self._stations or {}), None

    def _run_loop(self) -> None:
        while not self._stop_event.is_set():
            wait_sec = self.poll_once()
            if self._stop_event.wait(wait_sec):
                break

    def start(self) -> None:
        if self._thread is not None and self._thread.is_alive():
            return
        self._stop_event.clear()
        self._thread = threading.Thread(target=self._run_loop, name='arrivals-poller', daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None
