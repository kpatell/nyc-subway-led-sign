import {
  ARROW_DOWN_9X7,
  ARROW_UP_9X7,
  BULLET_MASK_11X11,
  getGlyph,
  GLYPH_ADVANCE,
  measureTextCols,
} from '@/lib/pixelFont';
import { getEtaLedColor, getRouteLedColor } from '@/lib/stations';
import type { ArrivalItem, Direction } from '@/types/subway';

export const MATRIX_COLS = 160;
export const MATRIX_ROWS = 42;

const COLOR_PCB_BG = '#050506';
const COLOR_UNLIT_LED = '#141418';
const COLOR_DIVIDER_LED = '#1e2530';
const COLOR_HEADER_TEXT = '#f3efe6';
const COLOR_ARROW_UP = '#38bdf8';
const COLOR_ARROW_DOWN = '#fbbf24';
const COLOR_WALK_TEXT = '#7dd3fc';
const COLOR_DEST_TEXT = '#f3efe6';
const COLOR_STATUS_TEXT = '#94a3b8';

type PixelGrid = Array<string | null>;

function createEmptyGrid(): PixelGrid {
  return new Array<string | null>(MATRIX_COLS * MATRIX_ROWS).fill(null);
}

function setPixel(grid: PixelGrid, x: number, y: number, color: string): void {
  if (x < 0 || x >= MATRIX_COLS || y < 0 || y >= MATRIX_ROWS) {
    return;
  }
  grid[y * MATRIX_COLS + x] = color;
}

function drawBitmap(
  grid: PixelGrid,
  bitmap: readonly string[],
  startX: number,
  startY: number,
  color: string,
): void {
  for (let row = 0; row < bitmap.length; row += 1) {
    const line = bitmap[row];
    if (!line) {
      continue;
    }
    for (let col = 0; col < line.length; col += 1) {
      if (line[col] === '1') {
        setPixel(grid, startX + col, startY + row, color);
      }
    }
  }
}

function drawText(
  grid: PixelGrid,
  text: string,
  startX: number,
  startY: number,
  color: string,
): void {
  for (let idx = 0; idx < text.length; idx += 1) {
    const char = text[idx];
    if (!char) {
      continue;
    }
    drawBitmap(grid, getGlyph(char), startX + idx * GLYPH_ADVANCE, startY, color);
  }
}

function drawRouteBullet(
  grid: PixelGrid,
  route: string,
  startX: number,
  startY: number,
): void {
  drawBitmap(grid, BULLET_MASK_11X11, startX, startY, getRouteLedColor(route));
  drawBitmap(grid, getGlyph(route[0] ?? '?'), startX + 3, startY + 2, '#ffffff');
}

export interface MatrixFrameInput {
  stationName: string;
  direction: Direction;
  walkMinutes: number;
  trains: readonly ArrivalItem[];
  statusMessage?: string;
}

export function buildMatrixGrid(input: MatrixFrameInput): PixelGrid {
  const grid = createEmptyGrid();

  // Header bar: Station name + directional pixel arrow on left, WALK Xm on right
  drawText(grid, input.stationName, 3, 2, COLOR_HEADER_TEXT);
  const arrowX = 3 + measureTextCols(input.stationName) + 4;
  const arrowBitmap = input.direction === 'uptown' ? ARROW_UP_9X7 : ARROW_DOWN_9X7;
  const arrowColor = input.direction === 'uptown' ? COLOR_ARROW_UP : COLOR_ARROW_DOWN;
  drawBitmap(grid, arrowBitmap, arrowX, 2, arrowColor);

  const walkLabel = `WALK ${input.walkMinutes}m`;
  const walkX = MATRIX_COLS - 3 - measureTextCols(walkLabel);
  drawText(grid, walkLabel, walkX, 2, COLOR_WALK_TEXT);

  // Subtle divider line separating header from the 2 train rows
  for (let x = 3; x < MATRIX_COLS - 3; x += 2) {
    setPixel(grid, x, 10, COLOR_DIVIDER_LED);
  }

  if (input.statusMessage) {
    const msg = input.statusMessage.slice(0, 24).toUpperCase();
    const msgX = Math.max(3, Math.floor((MATRIX_COLS - measureTextCols(msg)) / 2));
    drawText(grid, msg, msgX, 21, COLOR_STATUS_TEXT);
    return grid;
  }

  if (input.trains.length === 0) {
    const emptyMsg = 'NO CATCHABLE TRAINS';
    const emptyX = Math.max(3, Math.floor((MATRIX_COLS - measureTextCols(emptyMsg)) / 2));
    drawText(grid, emptyMsg, emptyX, 21, COLOR_STATUS_TEXT);
    return grid;
  }

  const rowTops = [13, 27] as const;
  for (let rowIndex = 0; rowIndex < 2; rowIndex += 1) {
    const train = input.trains[rowIndex];
    const rowY = rowTops[rowIndex];
    if (!train || rowY === undefined) {
      continue;
    }

    drawRouteBullet(grid, train.route, 3, rowY);

    const destText = train.destination.toUpperCase().slice(0, 16);
    drawText(grid, destText, 17, rowY + 2, COLOR_DEST_TEXT);

    const etaText = `${train.minutes} min`;
    const etaX = MATRIX_COLS - 3 - measureTextCols(etaText);
    const etaColor = getEtaLedColor(train.minutes, input.walkMinutes);
    drawText(grid, etaText, etaX, rowY + 2, etaColor);
  }

  return grid;
}

export function paintMatrixCanvas(
  canvas: HTMLCanvasElement,
  grid: PixelGrid,
): void {
  const cssWidth = canvas.clientWidth;
  if (cssWidth <= 0) {
    return;
  }

  const dpr = window.devicePixelRatio || 1;
  const pitch = cssWidth / MATRIX_COLS;
  const cssHeight = pitch * MATRIX_ROWS;

  const targetWidth = Math.round(cssWidth * dpr);
  const targetHeight = Math.round(cssHeight * dpr);
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  ctx.save();
  ctx.scale(dpr, dpr);

  ctx.fillStyle = COLOR_PCB_BG;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const diodeRadius = Math.max(1.2, pitch * 0.37);
  const haloRadius = Math.max(1.8, pitch * 0.62);
  const twoPi = Math.PI * 2;

  for (let y = 0; y < MATRIX_ROWS; y += 1) {
    const cy = (y + 0.5) * pitch;
    for (let x = 0; x < MATRIX_COLS; x += 1) {
      const cx = (x + 0.5) * pitch;
      const litColor = grid[y * MATRIX_COLS + x];

      if (!litColor) {
        ctx.fillStyle = COLOR_UNLIT_LED;
        ctx.beginPath();
        ctx.arc(cx, cy, diodeRadius, 0, twoPi);
        ctx.fill();
        continue;
      }

      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = litColor;
      ctx.beginPath();
      ctx.arc(cx, cy, haloRadius, 0, twoPi);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = litColor;
      ctx.beginPath();
      ctx.arc(cx, cy, diodeRadius, 0, twoPi);
      ctx.fill();
    }
  }

  ctx.restore();
}
