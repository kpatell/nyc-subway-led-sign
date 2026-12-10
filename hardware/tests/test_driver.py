"""Unit tests for the 128x32 HUB75 hardware driver."""

from __future__ import annotations

from datetime import datetime
import json
import unittest

from hardware.config import (
    CAROUSEL_SLIDES,
    COLOR_LED_AMBER,
    COLOR_LED_GREEN,
    COLOR_LED_WHITE,
    StationFeed,
    TrainArrival,
    compute_scheduled_brightness,
    filter_catchable_trains,
    get_eta_rgb,
)
from hardware.font import measure_text_px
from hardware.poller import ArrivalsPoller
from hardware.renderer import (
    COLOR_STATUS_OFFLINE,
    MATRIX_HEIGHT,
    MATRIX_WIDTH,
    render_ascii_preview,
    render_slide_frame,
)


def _sample_payload() -> bytes:
    payload = {
        'updatedAt': 1796871000,
        'mode': 'live',
        'stations': {
            'A30': {
                'id': 'A30',
                'name': '23 ST - 8 AV',
                'label': '23 & 8',
                'feed': 'ace',
                'uptown': [
                    {'route': 'C', 'destination': '168 St', 'minutes': 2, 'arrivalTime': 1796871120},
                    {'route': 'E', 'destination': 'Jamaica Center', 'minutes': 5, 'arrivalTime': 1796871300},
                    {'route': 'A', 'destination': 'Inwood-207 St', 'minutes': 8, 'arrivalTime': 1796871480},
                    {'route': 'C', 'destination': '168 St', 'minutes': 12, 'arrivalTime': 1796871720},
                ],
                'downtown': [
                    {'route': 'E', 'destination': 'World Trade Ctr', 'minutes': 4, 'arrivalTime': 1796871240},
                    {'route': 'C', 'destination': 'Euclid Av', 'minutes': 9, 'arrivalTime': 1796871540},
                ],
            },
            '130': {
                'id': '130',
                'name': '23 ST - 7 AV',
                'label': '23 & 7',
                'feed': '1234567',
                'uptown': [
                    {'route': '1', 'destination': 'Van Cortlandt Pk', 'minutes': 4, 'arrivalTime': 1796871240},
                    {'route': '1', 'destination': 'Van Cortlandt Pk', 'minutes': 10, 'arrivalTime': 1796871600},
                ],
                'downtown': [
                    {'route': '1', 'destination': 'South Ferry', 'minutes': 3, 'arrivalTime': 1796871180},
                ],
            },
            'D18': {
                'id': 'D18',
                'name': '23 ST - 6 AV',
                'label': '23 & 6',
                'feed': 'bdfm',
                'uptown': [
                    {'route': 'F', 'destination': 'Jamaica-179 St', 'minutes': 7, 'arrivalTime': 1796871420},
                ],
                'downtown': [
                    {'route': 'M', 'destination': 'Metropolitan Av', 'minutes': 14, 'arrivalTime': 1796871840},
                ],
            },
        },
    }
    return json.dumps(payload).encode('utf-8')


class HardwareDriverTests(unittest.TestCase):
    def test_filter_mode_a_and_slack_colors(self) -> None:
        arrivals = (
            TrainArrival('C', '168 St', 3, 100),
            TrainArrival('E', 'Jamaica Center', 4, 200),
            TrainArrival('A', 'Inwood-207 St', 7, 300),
            TrainArrival('C', '168 St', 11, 400),
        )
        catchable = filter_catchable_trains(arrivals, walk_minutes=4)
        self.assertEqual([t.minutes for t in catchable], [4, 7])
        self.assertEqual(get_eta_rgb(4, 4), COLOR_LED_GREEN)
        self.assertEqual(get_eta_rgb(6, 4), COLOR_LED_GREEN)
        self.assertEqual(get_eta_rgb(7, 4), COLOR_LED_AMBER)
        self.assertEqual(get_eta_rgb(9, 4), COLOR_LED_AMBER)
        self.assertEqual(get_eta_rgb(10, 4), COLOR_LED_WHITE)

    def test_header_and_rows_never_overlap_or_exceed_bounds(self) -> None:
        station = StationFeed(
            station_id='A30',
            name='23 ST - 8 AV',
            uptown=(
                TrainArrival('E', 'Ozone Pk-Lefferts Blvd', 4, 100),
                TrainArrival('A', 'Inwood-207 St Express', 18, 200),
            ),
            downtown=(
                TrainArrival('E', 'World Trade Ctr', 5, 150),
                TrainArrival('C', 'Euclid Av', 12, 250),
            ),
        )
        for slide in CAROUSEL_SLIDES:
            for walk in (3, 4, 6, 15):
                frame = render_slide_frame(slide, station, walk)
                for x, y in frame:
                    self.assertGreaterEqual(x, 0)
                    self.assertLess(x, MATRIX_WIDTH)
                    self.assertGreaterEqual(y, 0)
                    self.assertLess(y, MATRIX_HEIGHT)

                # Verify clear column separation between left arrow and right WALK label
                left_end = 1 + measure_text_px(slide.station_name) + 3 + 7
                walk_start = MATRIX_WIDTH - 1 - measure_text_px(f'WALK {walk}m')
                self.assertLess(left_end + 2, walk_start)

                # Verify row separator gap between destination and right ETA pixels
                source_arrivals = station.uptown if slide.direction == 'uptown' else station.downtown
                expected_rows = filter_catchable_trains(source_arrivals, walk)
                for idx, train in enumerate(expected_rows):
                    row_y = 12 if idx == 0 else 23
                    eta_start = MATRIX_WIDTH - 1 - measure_text_px(f'{train.minutes} min')
                    for sep_x in range(eta_start - 3, eta_start):
                        self.assertNotIn((sep_x, row_y), frame)

    def test_poller_backoff_and_90s_staleness(self) -> None:
        now = [100.0]
        should_fail = [False]

        def fetcher(_url: str, _timeout: float) -> bytes:
            if should_fail[0]:
                raise OSError('connection refused')
            return _sample_payload()

        poller = ArrivalsPoller(
            api_url='http://localhost:3001/api/arrivals',
            poll_interval_sec=15.0,
            stale_threshold_sec=90.0,
            fetcher=fetcher,
            clock=lambda: now[0],
        )

        # Initial poll before any success
        self.assertEqual(poller.get_snapshot(), (None, 'CONNECTING'))
        self.assertEqual(poller.poll_once(), 15.0)
        stations, status = poller.get_snapshot()
        self.assertIsNone(status)
        self.assertIsNotNone(stations)
        assert stations is not None
        self.assertEqual(stations['A30'].uptown[0].destination, '168 St')

        # Exponential backoff on consecutive failures: 2s, 4s, 8s, 15s cap
        should_fail[0] = True
        self.assertEqual(poller.poll_once(), 2.0)
        self.assertEqual(poller.poll_once(), 4.0)
        self.assertEqual(poller.poll_once(), 8.0)
        self.assertEqual(poller.poll_once(), 15.0)

        # Fresh up to 90.0s, stale after 90.0s
        now[0] = 189.9
        stations_ok, status_ok = poller.get_snapshot()
        self.assertIsNotNone(stations_ok)
        self.assertIsNone(status_ok)

        now[0] = 190.1
        stations_stale, status_stale = poller.get_snapshot()
        self.assertIsNone(stations_stale)
        self.assertEqual(status_stale, 'FEED OFFLINE')

        offline_frame = render_slide_frame(
            CAROUSEL_SLIDES[0], None, 4, status_override=status_stale
        )
        self.assertIn(COLOR_STATUS_OFFLINE, offline_frame.values())
        self.assertEqual(len(render_ascii_preview(offline_frame).splitlines()), MATRIX_HEIGHT)

    def test_brightness_schedule(self) -> None:
        noon = datetime(2026, 12, 9, 12, 0)
        late = datetime(2026, 12, 9, 23, 30)
        early = datetime(2026, 12, 9, 6, 45)
        self.assertEqual(compute_scheduled_brightness(noon, 50, 18, True), 50)
        self.assertEqual(compute_scheduled_brightness(late, 50, 18, True), 18)
        self.assertEqual(compute_scheduled_brightness(early, 50, 18, True), 18)
        self.assertEqual(compute_scheduled_brightness(late, 50, 18, False), 50)


if __name__ == '__main__':
    unittest.main()
