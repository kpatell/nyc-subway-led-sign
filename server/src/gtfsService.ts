import { createRequire } from 'node:module';
import type { transit_realtime as TransitRealtimeNamespace } from 'gtfs-realtime-bindings';
import { resolveDestination, STATIONS } from './stations.js';
import type {
  ArrivalItem,
  ArrivalsApiResponse,
  DirectionKey,
  FeedKey,
  StationArrivals,
  StationId,
  StationMeta,
} from './types.js';

const require = createRequire(import.meta.url);
const { transit_realtime } = require('gtfs-realtime-bindings') as {
  transit_realtime: typeof TransitRealtimeNamespace;
};

const FEED_CACHE_TTL_MS = 15_000;
const FETCH_TIMEOUT_MS = 8_000;
const MAX_ARRIVALS_PER_DIRECTION = 12;
const PAST_ARRIVAL_GRACE_SEC = 15;

interface CachedFeed {
  fetchedAtMs: number;
  message: TransitRealtimeNamespace.FeedMessage;
}

const feedCache = new Map<FeedKey, CachedFeed>();
const inFlightFetches = new Map<FeedKey, Promise<CachedFeed>>();

type LongLike = number | { toNumber(): number } | null | undefined;

function toUnixSeconds(value: LongLike): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const numeric = value.toNumber();
  return Number.isFinite(numeric) ? numeric : null;
}

function normalizeRoute(rawRouteId: string | null | undefined): string {
  const cleaned = (rawRouteId ?? '').trim().toUpperCase();
  if (cleaned === 'FX') {
    return 'F';
  }
  return cleaned || '?';
}

async function fetchAndDecodeFeed(station: StationMeta): Promise<CachedFeed> {
  const nowMs = Date.now();
  const existing = feedCache.get(station.feed);
  if (existing && nowMs - existing.fetchedAtMs < FEED_CACHE_TTL_MS) {
    return existing;
  }

  let pending = inFlightFetches.get(station.feed);
  if (!pending) {
    pending = (async () => {
      const headers: Record<string, string> = {};
      const apiKey = process.env.MTA_API_KEY?.trim();
      if (apiKey) {
        headers['x-api-key'] = apiKey;
      }

      const response = await fetch(station.feedUrl, {
        headers,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`MTA feed ${station.feed} responded with HTTP ${response.status}`);
      }

      const buffer = await response.arrayBuffer();
      const message = transit_realtime.FeedMessage.decode(new Uint8Array(buffer));
      const entry: CachedFeed = { fetchedAtMs: Date.now(), message };
      feedCache.set(station.feed, entry);
      return entry;
    })().finally(() => {
      inFlightFetches.delete(station.feed);
    });

    inFlightFetches.set(station.feed, pending);
  }

  try {
    return await pending;
  } catch (error) {
    if (existing) {
      return existing;
    }
    throw error;
  }
}

function extractDirectionArrivals(
  message: TransitRealtimeNamespace.FeedMessage,
  stationId: StationId,
  direction: DirectionKey,
  nowSec: number,
): ArrivalItem[] {
  const targetStopId = `${stationId}${direction}`;
  const seenKeys = new Set<string>();
  const items: ArrivalItem[] = [];

  for (const entity of message.entity) {
    const tripUpdate = entity.tripUpdate;
    const stopUpdates = tripUpdate?.stopTimeUpdate;
    if (!tripUpdate || !stopUpdates || stopUpdates.length === 0) {
      continue;
    }

    const tripId = tripUpdate.trip?.tripId ?? entity.id ?? '';
    const route = normalizeRoute(tripUpdate.trip?.routeId);
    const lastStopId = stopUpdates[stopUpdates.length - 1]?.stopId;

    for (const stopTime of stopUpdates) {
      if (stopTime.stopId !== targetStopId) {
        continue;
      }

      const eventSec =
        toUnixSeconds(stopTime.arrival?.time) ?? toUnixSeconds(stopTime.departure?.time);
      if (eventSec === null || eventSec < nowSec - PAST_ARRIVAL_GRACE_SEC) {
        continue;
      }

      const dedupeKey = tripId || `${route}-${eventSec}`;
      if (seenKeys.has(dedupeKey)) {
        continue;
      }
      seenKeys.add(dedupeKey);

      items.push({
        route,
        destination: resolveDestination(route, direction, lastStopId),
        minutes: Math.max(0, Math.floor((eventSec - nowSec) / 60)),
        arrivalTime: eventSec,
      });
    }
  }

  items.sort((a, b) => a.arrivalTime - b.arrivalTime);
  return items.slice(0, MAX_ARRIVALS_PER_DIRECTION);
}

export async function getLiveArrivalsResponse(): Promise<ArrivalsApiResponse> {
  const nowSec = Math.floor(Date.now() / 1000);
  const decoded = await Promise.all(
    STATIONS.map(async (station): Promise<[StationId, StationArrivals]> => {
      const feed = await fetchAndDecodeFeed(station);
      return [
        station.id,
        {
          id: station.id,
          name: station.name,
          label: station.label,
          feed: station.feed,
          uptown: extractDirectionArrivals(feed.message, station.id, 'N', nowSec),
          downtown: extractDirectionArrivals(feed.message, station.id, 'S', nowSec),
        },
      ];
    }),
  );

  const stations = Object.fromEntries(decoded) as Record<StationId, StationArrivals>;
  return {
    updatedAt: nowSec,
    mode: 'live',
    stations,
  };
}

const MOCK_RAW: Record<
  StationId,
  {
    uptown: Array<{ route: string; mins: number }>;
    downtown: Array<{ route: string; mins: number }>;
  }
> = {
  A30: {
    uptown: [
      { route: 'C', mins: 2 },
      { route: 'E', mins: 5 },
      { route: 'C', mins: 9 },
      { route: 'E', mins: 14 },
    ],
    downtown: [
      { route: 'E', mins: 1 },
      { route: 'C', mins: 6 },
      { route: 'E', mins: 10 },
      { route: 'C', mins: 15 },
    ],
  },
  '130': {
    uptown: [
      { route: '1', mins: 1 },
      { route: '1', mins: 4 },
      { route: '1', mins: 9 },
      { route: '1', mins: 14 },
    ],
    downtown: [
      { route: '1', mins: 2 },
      { route: '1', mins: 5 },
      { route: '1', mins: 11 },
      { route: '1', mins: 16 },
    ],
  },
  D18: {
    uptown: [
      { route: 'F', mins: 3 },
      { route: 'M', mins: 7 },
      { route: 'F', mins: 11 },
      { route: 'M', mins: 16 },
    ],
    downtown: [
      { route: 'M', mins: 4 },
      { route: 'F', mins: 8 },
      { route: 'M', mins: 12 },
      { route: 'F', mins: 18 },
    ],
  },
};

export function getMockArrivalsResponse(): ArrivalsApiResponse {
  const nowSec = Math.floor(Date.now() / 1000);
  const toList = (
    rows: Array<{ route: string; mins: number }>,
    direction: DirectionKey,
  ): ArrivalItem[] =>
    rows.map((row) => ({
      route: row.route,
      destination: resolveDestination(row.route, direction, null),
      minutes: row.mins,
      arrivalTime: nowSec + row.mins * 60,
    }));

  const entries = STATIONS.map((station): [StationId, StationArrivals] => {
    const raw = MOCK_RAW[station.id];
    return [
      station.id,
      {
        id: station.id,
        name: station.name,
        label: station.label,
        feed: station.feed,
        uptown: toList(raw.uptown, 'N'),
        downtown: toList(raw.downtown, 'S'),
      },
    ];
  });

  return {
    updatedAt: nowSec,
    mode: 'mock',
    stations: Object.fromEntries(entries) as Record<StationId, StationArrivals>,
  };
}
