"""Matrix output adapters: physical rpi-rgb-led-matrix SwapOnVSync & headless adapter."""

from __future__ import annotations

from typing import Any, Protocol

from hardware.config import MatrixConfig
from hardware.renderer import FrameBuffer


class MatrixAdapter(Protocol):
    def render_frame(self, frame: FrameBuffer, brightness: int) -> None: ...

    def clear(self) -> None: ...


class HeadlessAdapter:
    """In-memory framebuffer sink for dry runs, ASCII previews, and automated tests."""

    def __init__(self) -> None:
        self.last_frame: FrameBuffer = {}
        self.last_brightness: int = 50
        self.render_count: int = 0
        self.cleared: bool = False

    def render_frame(self, frame: FrameBuffer, brightness: int) -> None:
        self.last_frame = dict(frame)
        self.last_brightness = brightness
        self.render_count += 1
        self.cleared = False

    def clear(self) -> None:
        self.last_frame = {}
        self.cleared = True


class RgbMatrixAdapter:
    """Double-buffered HUB75 driver backed by rpi-rgb-led-matrix."""

    def __init__(self, config: MatrixConfig) -> None:
        from rgbmatrix import RGBMatrix, RGBMatrixOptions  # type: ignore[import-not-found]

        options = RGBMatrixOptions()
        options.rows = config.led_rows
        options.cols = config.led_cols
        options.chain_length = config.led_chain
        options.hardware_mapping = config.led_gpio_mapping
        options.gpio_slowdown = config.led_slowdown_gpio
        options.brightness = config.day_brightness
        options.drop_privileges = False

        self._matrix: Any = RGBMatrix(options=options)
        self._canvas: Any = self._matrix.CreateFrameCanvas()
        self._current_brightness = config.day_brightness

    def render_frame(self, frame: FrameBuffer, brightness: int) -> None:
        if brightness != self._current_brightness:
            self._matrix.brightness = brightness
            self._current_brightness = brightness

        self._canvas.Clear()
        for (x, y), (r, g, b) in frame.items():
            self._canvas.SetPixel(x, y, r, g, b)
        self._canvas = self._matrix.SwapOnVSync(self._canvas)

    def clear(self) -> None:
        self._matrix.Clear()
