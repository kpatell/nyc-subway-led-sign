"""Entrypoint for the Chelsea 23rd St 128x32 HUB75 RGB LED matrix sign."""

from __future__ import annotations

import argparse
from datetime import datetime
import logging
import signal
import threading
import time
from zoneinfo import ZoneInfo

from hardware.config import CAROUSEL_SLIDES, DEFAULT_WALK_MINUTES, MatrixConfig, compute_scheduled_brightness
from hardware.display import HeadlessAdapter, MatrixAdapter, RgbMatrixAdapter
from hardware.poller import ArrivalsPoller
from hardware.renderer import render_ascii_preview, render_slide_frame

NYC_TZ = ZoneInfo('America/New_York')


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description='Chelsea 23rd St 128x32 HUB75 NYC Subway LED Matrix Driver'
    )
    parser.add_argument('--led-rows', type=int, default=32)
    parser.add_argument('--led-cols', type=int, default=64)
    parser.add_argument('--led-chain', type=int, default=2)
    parser.add_argument('--led-gpio-mapping', type=str, default='adafruit-hat')
    parser.add_argument('--led-slowdown-gpio', type=int, default=4)
    parser.add_argument('--led-brightness', type=int, default=50)
    parser.add_argument('--night-brightness', type=int, default=18)
    parser.add_argument(
        '--fixed-brightness',
        action='store_true',
        help='Disable day/night brightness schedule and hold --led-brightness',
    )
    parser.add_argument('--api-url', type=str, default='http://localhost:3001/api/arrivals')
    parser.add_argument('--poll-interval', type=float, default=15.0)
    parser.add_argument('--http-timeout', type=float, default=5.0)
    parser.add_argument('--stale-seconds', type=float, default=90.0)
    parser.add_argument('--slide-seconds', type=float, default=6.0)
    parser.add_argument('--walk-a30', type=int, default=DEFAULT_WALK_MINUTES['A30'])
    parser.add_argument('--walk-130', type=int, default=DEFAULT_WALK_MINUTES['130'])
    parser.add_argument('--walk-d18', type=int, default=DEFAULT_WALK_MINUTES['D18'])
    parser.add_argument('--dry-run', action='store_true', help='Run without GPIO matrix hardware')
    parser.add_argument('--once', action='store_true', help='Poll once, render first slide, and exit')
    parser.add_argument('--ascii', action='store_true', help='Print ASCII matrix preview on --once')
    return parser.parse_args(argv)


def build_config(args: argparse.Namespace) -> MatrixConfig:
    return MatrixConfig(
        led_rows=args.led_rows,
        led_cols=args.led_cols,
        led_chain=args.led_chain,
        led_gpio_mapping=args.led_gpio_mapping,
        led_slowdown_gpio=args.led_slowdown_gpio,
        day_brightness=args.led_brightness,
        night_brightness=args.night_brightness,
        schedule_brightness=not args.fixed_brightness,
        api_url=args.api_url,
        poll_interval_sec=args.poll_interval,
        http_timeout_sec=args.http_timeout,
        stale_threshold_sec=args.stale_seconds,
        slide_duration_sec=args.slide_seconds,
        walk_minutes={
            'A30': args.walk_a30,
            '130': args.walk_130,
            'D18': args.walk_d18,
        },
    )


def run_driver(config: MatrixConfig, dry_run: bool, once: bool, ascii_out: bool) -> int:
    adapter: MatrixAdapter = HeadlessAdapter() if dry_run else RgbMatrixAdapter(config)
    poller = ArrivalsPoller(
        api_url=config.api_url,
        poll_interval_sec=config.poll_interval_sec,
        http_timeout_sec=config.http_timeout_sec,
        stale_threshold_sec=config.stale_threshold_sec,
    )

    stop_event = threading.Event()

    def handle_signal(signum: int, _frame: object) -> None:
        logging.info('Received signal %d; shutting down cleanly', signum)
        stop_event.set()

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    if once:
        poller.poll_once()
        stations, status_override = poller.get_snapshot()
        slide = CAROUSEL_SLIDES[0]
        station_feed = stations.get(slide.station_id) if stations else None
        brightness = compute_scheduled_brightness(
            datetime.now(NYC_TZ),
            config.day_brightness,
            config.night_brightness,
            config.schedule_brightness,
            config.night_start_hour,
            config.night_end_hour,
        )
        frame = render_slide_frame(
            slide,
            station_feed,
            config.walk_minutes[slide.station_id],
            status_override=status_override,
        )
        adapter.render_frame(frame, brightness)
        if ascii_out:
            print(render_ascii_preview(frame))
        return 0

    poller.start()
    slide_index = 0
    last_slide_switch = time.monotonic()

    try:
        while not stop_event.is_set():
            now_mono = time.monotonic()
            if now_mono - last_slide_switch >= config.slide_duration_sec:
                slide_index = (slide_index + 1) % len(CAROUSEL_SLIDES)
                last_slide_switch = now_mono

            slide = CAROUSEL_SLIDES[slide_index]
            stations, status_override = poller.get_snapshot(now_mono)
            station_feed = stations.get(slide.station_id) if stations else None
            brightness = compute_scheduled_brightness(
                datetime.now(NYC_TZ),
                config.day_brightness,
                config.night_brightness,
                config.schedule_brightness,
                config.night_start_hour,
                config.night_end_hour,
            )
            frame = render_slide_frame(
                slide,
                station_feed,
                config.walk_minutes[slide.station_id],
                status_override=status_override,
            )
            adapter.render_frame(frame, brightness)
            stop_event.wait(0.5)
    finally:
        poller.stop()
        adapter.clear()

    return 0


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s [%(levelname)s] %(name)s: %(message)s',
    )
    args = parse_args(argv)
    config = build_config(args)
    return run_driver(config, dry_run=args.dry_run, once=args.once, ascii_out=args.ascii)


if __name__ == '__main__':
    raise SystemExit(main())
