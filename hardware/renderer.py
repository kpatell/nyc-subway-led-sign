"""128x32 LED framebuffer renderer for Chelsea 23rd St slides."""

from __future__ import annotations

from hardware.config import (
    RgbColor,
    SlideSpec,
    StationFeed,
    filter_catchable_trains,
    get_eta_rgb,
    get_route_rgb,
)
from hardware.font import (
    ARROW_DOWN_7X7,
    ARROW_UP_7X7,
    BULLET_MASK_9X9,
    clip_text_to_px,
    get_glyph,
    measure_text_px,
)

MATRIX_WIDTH = 128
MATRIX_HEIGHT = 32

COLOR_HEADER_TEXT: RgbColor = (243, 239, 230)
COLOR_ARROW_UP: RgbColor = (56, 189, 248)
COLOR_ARROW_DOWN: RgbColor = (251, 191, 36)
COLOR_WALK_TEXT: RgbColor = (125, 211, 252)
COLOR_DIVIDER: RgbColor = (28, 35, 46)
COLOR_DEST_TEXT: RgbColor = (243, 239, 230)
COLOR_BULLET_GLYPH: RgbColor = (255, 255, 255)
COLOR_STATUS_MUTED: RgbColor = (148, 163, 184)
COLOR_STATUS_OFFLINE: RgbColor = (255, 85, 68)

FrameBuffer = dict[tuple[int, int], RgbColor]


def _set_pixel(frame: FrameBuffer, x: int, y: int, color: RgbColor) -> None:
    if 0 <= x < MATRIX_WIDTH and 0 <= y < MATRIX_HEIGHT:
        frame[(x, y)] = color


def _draw_bitmap(
    frame: FrameBuffer,
    bitmap: tuple[str, ...],
    start_x: int,
    start_y: int,
    color: RgbColor,
) -> None:
    for row_idx, line in enumerate(bitmap):
        for col_idx, bit in enumerate(line):
            if bit == '1':
                _set_pixel(frame, start_x + col_idx, start_y + row_idx, color)


def _draw_text(
    frame: FrameBuffer,
    text: str,
    start_x: int,
    start_y: int,
    color: RgbColor,
) -> int:
    cursor_x = start_x
    for idx, ch in enumerate(text):
        glyph = get_glyph(ch)
        _draw_bitmap(frame, glyph, cursor_x, start_y, color)
        cursor_x += len(glyph[0])
        if idx < len(text) - 1:
            cursor_x += 1
    return cursor_x


def _draw_bullet(frame: FrameBuffer, route: str, start_x: int, start_y: int) -> None:
    _draw_bitmap(frame, BULLET_MASK_9X9, start_x, start_y, get_route_rgb(route))
    glyph = get_glyph(route[0] if route else '?')
    glyph_w = len(glyph[0])
    offset_x = (9 - glyph_w) // 2
    _draw_bitmap(frame, glyph, start_x + offset_x, start_y + 1, COLOR_BULLET_GLYPH)


def render_slide_frame(
    slide: SlideSpec,
    station: StationFeed | None,
    walk_minutes: int,
    status_override: str | None = None,
) -> FrameBuffer:
    """Render a single 128x32 frame for the active slide."""
    frame: FrameBuffer = {}

    # Header bar (y=1..7): station name + arrow on left, WALK Xm on right
    end_x = _draw_text(frame, slide.station_name, 1, 1, COLOR_HEADER_TEXT)
    arrow_bitmap = ARROW_UP_7X7 if slide.direction == 'uptown' else ARROW_DOWN_7X7
    arrow_color = COLOR_ARROW_UP if slide.direction == 'uptown' else COLOR_ARROW_DOWN
    _draw_bitmap(frame, arrow_bitmap, end_x + 3, 1, arrow_color)

    walk_label = f'WALK {walk_minutes}m'
    walk_x = MATRIX_WIDTH - 1 - measure_text_px(walk_label)
    _draw_text(frame, walk_label, walk_x, 1, COLOR_WALK_TEXT)

    # Subtle divider line at y=9
    for x in range(1, MATRIX_WIDTH - 1, 2):
        _set_pixel(frame, x, 9, COLOR_DIVIDER)

    if status_override:
        msg = status_override.upper()
        msg_x = max(1, (MATRIX_WIDTH - measure_text_px(msg)) // 2)
        color = COLOR_STATUS_OFFLINE if 'OFFLINE' in msg else COLOR_STATUS_MUTED
        _draw_text(frame, msg, msg_x, 17, color)
        return frame

    arrivals = (
        (station.uptown if slide.direction == 'uptown' else station.downtown)
        if station is not None
        else ()
    )
    catchable = filter_catchable_trains(arrivals, walk_minutes)

    if not catchable:
        empty_msg = 'NO CATCHABLE TRAINS'
        empty_x = max(1, (MATRIX_WIDTH - measure_text_px(empty_msg)) // 2)
        _draw_text(frame, empty_msg, empty_x, 17, COLOR_STATUS_MUTED)
        return frame

    row_bullet_tops = (11, 22)
    for idx, train in enumerate(catchable[:2]):
        bullet_y = row_bullet_tops[idx]
        text_y = bullet_y + 1
        _draw_bullet(frame, train.route, 1, bullet_y)

        eta_text = f'{train.minutes} min'
        eta_x = MATRIX_WIDTH - 1 - measure_text_px(eta_text)
        _draw_text(frame, eta_text, eta_x, text_y, get_eta_rgb(train.minutes, walk_minutes))

        dest_x = 12
        max_dest_px = (eta_x - 3) - dest_x
        dest_text = clip_text_to_px(train.destination.upper(), max_dest_px)
        _draw_text(frame, dest_text, dest_x, text_y, COLOR_DEST_TEXT)

    return frame


def render_ascii_preview(frame: FrameBuffer) -> str:
    """Render a 128x32 frame buffer as ASCII blocks for terminal inspection."""
    rows: list[str] = []
    for y in range(MATRIX_HEIGHT):
        chars = ['#' if (x, y) in frame else '.' for x in range(MATRIX_WIDTH)]
        rows.append(''.join(chars))
    return '\n'.join(rows)
