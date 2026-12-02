import type { ArrivalItem, SlideConfig, StationId } from '@/types/subway';

export const CAROUSEL_SLIDES: readonly SlideConfig[] = [
  { index: 0, stationId: 'A30', stationName: '23 ST - 8 AV', shortLabel: '23 & 8', direction: 'uptown' },
  { index: 1, stationId: 'A30', stationName: '23 ST - 8 AV', shortLabel: '23 & 8', direction: 'downtown' },
  { index: 2, stationId: '130', stationName: '23 ST - 7 AV', shortLabel: '23 & 7', direction: 'uptown' },
  { index: 3, stationId: '130', stationName: '23 ST - 7 AV', shortLabel: '23 & 7', direction: 'downtown' },
  { index: 4, stationId: 'D18', stationName: '23 ST - 6 AV', shortLabel: '23 & 6', direction: 'uptown' },
  { index: 5, stationId: 'D18', stationName: '23 ST - 6 AV', shortLabel: '23 & 6', direction: 'downtown' },
];

export const DEFAULT_WALK_MINUTES: Record<StationId, number> = {
  A30: 4,
  '130': 3,
  D18: 6,
};

export const ROUTE_LED_COLORS: Record<string, string> = {
  A: '#0a58ff',
  C: '#0a58ff',
  E: '#0a58ff',
  '1': '#ee352e',
  '2': '#ee352e',
  '3': '#ee352e',
  B: '#ff6319',
  D: '#ff6319',
  F: '#ff6319',
  M: '#ff6319',
};

export function getRouteLedColor(route: string): string {
  return ROUTE_LED_COLORS[route] ?? '#6d6e71';
}

/**
 * Filter Mode A: hide any train with ETA < walkTime and show the next 2 catchable trains.
 */
export function filterCatchableTrains(
  arrivals: readonly ArrivalItem[],
  walkMinutes: number,
): ArrivalItem[] {
  return arrivals.filter((train) => train.minutes >= walkMinutes).slice(0, 2);
}

/**
 * Color-only departure cue on the right-aligned ETA text:
 * green = leave-now window (0..2m slack), amber = approaching (3..5m slack), white = further out.
 */
export function getEtaLedColor(minutes: number, walkMinutes: number): string {
  const slack = minutes - walkMinutes;
  if (slack <= 2) {
    return '#22ff66';
  }
  if (slack <= 5) {
    return '#ffb000';
  }
  return '#f5f5f7';
}
