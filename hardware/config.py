"""Configuration, slide definitions, walk-time filtering, and brightness schedules."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

StationId = Literal['A30', '130', 'D18']
Direction = Literal['uptown', 'downtown']
RgbColor = tuple[int, int, int]

COLOR_LED_GREEN: RgbColor = (34, 255, 102)
COLOR_LED_AMBER: RgbColor = (255, 176, 0)
COLOR_LED_WHITE: RgbColor = (245, 245, 247)
COLOR_FALLBACK_BULLET: RgbColor = (109, 110, 113)

ROUTE_COLORS: dict[str, RgbColor] = {
    'A': (10, 88, 255),
    'C': (10, 88, 255),
    'E': (10, 88, 255),
    '1': (238, 53, 46),
    '2': (238, 53, 46),
    '3': (238, 53, 46),
    'B': (255, 99, 25),
    'D': (255, 99, 25),
    'F': (255, 99, 25),
    'M': (255, 99, 25),
}


@dataclass(frozen=True)
class SlideSpec:
    station_id: StationId
    station_name: str
    direction: Direction


@dataclass(frozen=True)
class TrainArrival:
    route: str
    destination: str
    minutes: int
    arrival_time: int


@dataclass(frozen=True)
class StationFeed:
    station_id: StationId
    name: str
    uptown: tuple[TrainArrival, ...]
    downtown: tuple[TrainArrival, ...]


CAROUSEL_SLIDES: tuple[SlideSpec, ...] = (
    SlideSpec('A30', '23 ST - 8 AV', 'uptown'),
    SlideSpec('A30', '23 ST - 8 AV', 'downtown'),
    SlideSpec('130', '23 ST - 7 AV', 'uptown'),
    SlideSpec('130', '23 ST - 7 AV', 'downtown'),
    SlideSpec('D18', '23 ST - 6 AV', 'uptown'),
    SlideSpec('D18', '23 ST - 6 AV', 'downtown'),
)

DEFAULT_WALK_MINUTES: dict[StationId, int] = {
    'A30': 4,
    '130': 3,
    'D18': 6,
}


@dataclass(frozen=True)
class MatrixConfig:
    led_rows: int = 32
    led_cols: int = 64
    led_chain: int = 2
    led_gpio_mapping: str = 'adafruit-hat'
    led_slowdown_gpio: int = 4
    day_brightness: int = 50
    night_brightness: int = 18
    schedule_brightness: bool = True
    night_start_hour: int = 22
    night_end_hour: int = 7
    api_url: str = 'http://localhost:3001/api/arrivals'
    poll_interval_sec: float = 15.0
    http_timeout_sec: float = 5.0
    stale_threshold_sec: float = 90.0
    slide_duration_sec: float = 6.0
    walk_minutes: dict[StationId, int] = field(
        default_factory=lambda: dict(DEFAULT_WALK_MINUTES)
    )


def get_route_rgb(route: str) -> RgbColor:
    return ROUTE_COLORS.get(route.upper(), COLOR_FALLBACK_BULLET)


def filter_catchable_trains(
    arrivals: tuple[TrainArrival, ...] | list[TrainArrival],
    walk_minutes: int,
) -> list[TrainArrival]:
    """Filter Mode A: drop trains with ETA < walkTime and return next 2 catchable trains."""
    return [train for train in arrivals if train.minutes >= walk_minutes][:2]


def get_eta_rgb(minutes: int, walk_minutes: int) -> RgbColor:
    """Color-only departure cue based on slack above walking time."""
    slack = minutes - walk_minutes
    if slack <= 2:
        return COLOR_LED_GREEN
    if slack <= 5:
        return COLOR_LED_AMBER
    return COLOR_LED_WHITE


def clamp_brightness(value: int) -> int:
    return max(1, min(100, value))


def compute_scheduled_brightness(
    now_local: datetime,
    day_brightness: int,
    night_brightness: int,
    schedule_enabled: bool,
    night_start_hour: int = 22,
    night_end_hour: int = 7,
) -> int:
    """Return daytime or overnight PWM brightness percentage."""
    if not schedule_enabled:
        return clamp_brightness(day_brightness)

    hour = now_local.hour
    is_night = (
        hour >= night_start_hour or hour < night_end_hour
        if night_start_hour > night_end_hour
        else night_start_hour <= hour < night_end_hour
    )
    target = night_brightness if is_night else day_brightness
    return clamp_brightness(target)
