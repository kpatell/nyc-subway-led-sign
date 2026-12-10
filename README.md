# Chelsea 23rd St — Tidbyt / HUB75 NYC Subway LED Sign

A full-screen, walnut-framed RGB LED dot-matrix display (Tidbyt / HUB75 aesthetic) for a Chelsea apartment, paired with a lightweight Node.js MTA GTFS-Realtime proxy (`server/`).

## Project Goal & Phase 2 Hardware Migration Path

This repository intentionally maintains a **strict separation between the MTA data backend and the pixel-grid frontend**:

```mermaid
flowchart LR
  MTA["MTA GTFS-RT Protobuf Feeds (ace, 1234567, bdfm)"]
  Proxy["Node.js + Express GTFS-RT Proxy (:3001)"]
  Web["Phase 1: Web HTML5 Canvas LED Matrix (:5173)"]
  HW["Phase 2: ESP32 / Raspberry Pi HUB75 RGB Panels"]

  MTA -- "Binary Protobuf (no API key)" --> Proxy
  Proxy -- "GET /api/arrivals (lightweight JSON)" --> Web
  Proxy -- "GET /api/arrivals (identical JSON contract)" --> HW
```

- **Phase 1 (Current Prototype)**: A React + HTML5 `<canvas>` renderer (`160×42` circular RGB diodes inside a warm walnut bezel) consumes `/api/arrivals` and lets household members and guests know when to walk out the door.
- **Phase 2 (Physical HUB75 Hardware)**: An ESP32 (e.g., `ESP32-HUB75-MatrixPanel-DMA` + `ArduinoJson`) or Raspberry Pi (`rpi-rgb-led-matrix`) driving physical HUB75 LED matrix panels polls the exact same `GET http://<host>:3001/api/arrivals` JSON feed—requiring zero changes to MTA protobuf decoding.

## Stations & Feeds

| Station | Uptown Stop | Downtown Stop | MTA Feed | Lines | Default Walk Buffer |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **23 ST - 8 AV** | `A30N` | `A30S` | `nyct%2Fgtfs-ace` | `A`, `C`, `E` | `4m` |
| **23 ST - 7 AV** | `130N` | `130S` | `nyct%2Fgtfs` (`1234567`) | `1` (plus `2` late nights) | `3m` |
| **23 ST - 6 AV** | `D18N` | `D18S` | `nyct%2Fgtfs-bdfm` | `F`, `M` | `6m` |

## Display & UX Rules

- **Wide 2-Row LED Matrix (`160×42` circular diodes)**: True circular RGB LEDs with subtle PCB background and radial diode glow inside a walnut wood housing.
- **Auto-Cycling 6-Slide Carousel**: Cycles `23 & 8 ▲` → `23 & 8 ▼` → `23 & 7 ▲` → `23 & 7 ▼` → `23 & 6 ▲` → `23 & 6 ▼`, with slide-selector pills, Pause/Play, and a **Live MTA Proxy** / **Simulation Mode** toggle.
- **Clean Header Bar**: Station name + directional pixel arrow (`▲` / `▼`) on the left, `WALK Xm` on the right (no `"UPTOWN"`/`"DOWNTOWN"` text, no overlap).
- **Strict Filter Mode A**: Hides any train with `ETA < walkTime` and displays the next **2 catchable trains**.
- **Color-Only Departure Cue**: Right-aligned `X min` text signals urgency purely by LED color (`green` = leave now `0–2m` slack, `amber` = approaching `3–5m` slack, `white` = further out `>5m` slack), with no `"GO"` text badges.

## Quick Start

### 1. Install Dependencies & Enable Git Hooks

```bash
npm run setup
```

### 2. Run Backend Proxy & Web LED Matrix

Start the MTA GTFS-RT proxy (`http://localhost:3001`):

```bash
npm run dev:server
```

Start the Vite LED matrix frontend (`http://localhost:5173`):

```bash
npm run dev:frontend
```

> **Simulation Mode**: Switch between **Live MTA Proxy** (`http://localhost:3001/api/arrivals`) and **Simulation Mode** directly in the control bar below the walnut display.

## Backend API Contract (`GET /api/arrivals`)

```json
{
  "updatedAt": 1796176957,
  "mode": "live",
  "stations": {
    "A30": {
      "id": "A30",
      "name": "23 ST - 8 AV",
      "label": "23 & 8",
      "feed": "ace",
      "uptown": [
        { "route": "C", "destination": "168 St", "minutes": 4, "arrivalTime": 1796177197 }
      ],
      "downtown": [
        { "route": "E", "destination": "World Trade Ctr", "minutes": 5, "arrivalTime": 1796177257 }
      ]
    }
  }
}
```

- `GET /api/health` — Returns `{ "status": "ok", "timestamp": "...", "stations": ["A30", "130", "D18"] }`.
- `GET /api/arrivals` — Returns live normalized arrivals (`uptown`/`downtown`, up to 12 sorted trains per direction for client/hardware walk-time filtering). Pass `?mock=true` for deterministic test payloads.

## Safeguards & Validation

```bash
npm run validate
```

Runs `server` + `frontend` TypeScript checks (`tsc --noEmit`), ESLint (`eslint .`), production build (`vite build`), and Python hardware unit tests (`npm run test:hardware`). See [CONTRIBUTING.md](CONTRIBUTING.md) and [AG_VALIDATION_RULES.md](AG_VALIDATION_RULES.md) for Conventional Commits, `.githooks/`, and GitHub Actions CI details.

## Phase 2: Raspberry Pi 4 + HUB75 Hardware Setup

The `hardware/` package renders directly onto **two chained `64×32` P5 HUB75 panels (`128×32`)** driven by a Raspberry Pi 4 + Adafruit RGB Matrix Bonnet (`adafruit-hat`) via `rpi-rgb-led-matrix` (`SwapOnVSync`).

### Desk Testing

Start `server/` (`http://localhost:3001`) and test the matrix driver:

```bash
# Terminal ASCII check (no GPIO required)
python3 -m hardware.main --dry-run --once --ascii

# Physical panel desk test (fixed 50% brightness)
sudo python3 -m hardware.main \
  --led-rows=32 --led-cols=64 --led-chain=2 \
  --led-gpio-mapping=adafruit-hat --led-slowdown-gpio=4 \
  --led-brightness=50 --fixed-brightness
```

### Persistent `systemd` Services (Auto-Start on Boot)

Install both `nyc-subway-proxy.service` and `nyc-subway-matrix.service`:

```bash
sudo ./hardware/install-services.sh
```

- Tune walk buffers, day/night PWM brightness (`LED_BRIGHTNESS=50`, `NIGHT_BRIGHTNESS=18` from `22:00–07:00 America/New_York`), or slide timing in `/etc/default/nyc-subway-matrix` (seeded from [hardware/matrix.env.example](hardware/matrix.env.example)).
- Monitor logs: `journalctl -u nyc-subway-proxy -u nyc-subway-matrix -f`
- If `/api/arrivals` fails or data exceeds `90s` old (`monotonic` clock), the panels display `FEED OFFLINE` until the proxy recovers.

## License

MIT — see [LICENSE](LICENSE).
