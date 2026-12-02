import type { DirectionKey, StationId, StationMeta } from './types.js';

export const STATIONS: readonly StationMeta[] = [
  {
    id: 'A30',
    name: '23 ST - 8 AV',
    label: '23 & 8',
    feed: 'ace',
    feedUrl: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-ace',
  },
  {
    id: '130',
    name: '23 ST - 7 AV',
    label: '23 & 7',
    feed: '1234567',
    feedUrl: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs',
  },
  {
    id: 'D18',
    name: '23 ST - 6 AV',
    label: '23 & 6',
    feed: 'bdfm',
    feedUrl: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-bdfm',
  },
];

export const STATION_BY_ID: Record<StationId, StationMeta> = {
  A30: STATIONS[0]!,
  '130': STATIONS[1]!,
  D18: STATIONS[2]!,
};

const TERMINAL_NAMES_BY_STOP: Record<string, string> = {
  A02: 'Inwood-207 St',
  A09: '168 St',
  A12: '145 St',
  A24: '59 St-Col Cir',
  A36: 'Canal St',
  A38: 'Chambers St',
  A40: 'Fulton St',
  A41: 'High St',
  A42: 'Jay St-Metro',
  A46: 'Nostrand Av',
  A55: 'Euclid Av',
  A61: 'Rockaway Blvd',
  A65: 'Ozone Pk-Lefferts',
  E01: 'World Trade Ctr',
  G05: 'Jamaica Center',
  G08: 'Forest Hills-71',
  H11: 'Far Rockaway',
  H15: 'Rockaway Park',
  '101': 'Van Cortlandt Pk',
  '103': '238 St',
  '108': '191 St',
  '112': '168 St',
  '115': '137 St-City Col',
  '120': '96 St',
  '132': '14 St',
  '137': 'Chambers St',
  '142': 'South Ferry',
  '201': 'Wakefield-241 St',
  '247': 'Flatbush Av',
  '257': 'New Lots Av',
  '301': 'Harlem-148 St',
  D01: 'Norwood-205 St',
  D03: 'Bedford Pk Blvd',
  D13: '145 St',
  D20: 'W 4 St',
  D21: 'Bway-Lafayette',
  D24: 'Brighton Beach',
  D43: 'Coney Island',
  F01: 'Jamaica-179 St',
  F14: '2 Av',
  F27: 'Church Av',
  F35: 'Kings Hwy',
  F39: 'Coney Island',
  M01: 'Metropolitan Av',
  M11: 'Myrtle Av',
  M18: 'Essex St',
};

const ROUTE_DEFAULT_TERMINAL: Record<string, Record<DirectionKey, string>> = {
  A: { N: 'Inwood-207 St', S: 'Far Rockaway' },
  C: { N: '168 St', S: 'Euclid Av' },
  E: { N: 'Jamaica Center', S: 'World Trade Ctr' },
  '1': { N: 'Van Cortlandt Pk', S: 'South Ferry' },
  '2': { N: 'Wakefield-241 St', S: 'Flatbush Av' },
  '3': { N: 'Harlem-148 St', S: 'New Lots Av' },
  B: { N: 'Bedford Pk Blvd', S: 'Brighton Beach' },
  D: { N: 'Norwood-205 St', S: 'Coney Island' },
  F: { N: 'Jamaica-179 St', S: 'Coney Island' },
  M: { N: 'Forest Hills-71', S: 'Metropolitan Av' },
};

export function resolveDestination(
  route: string,
  direction: DirectionKey,
  lastStopId: string | null | undefined,
): string {
  if (lastStopId) {
    const baseStopId = lastStopId.replace(/[NS]$/, '');
    const terminalName = TERMINAL_NAMES_BY_STOP[baseStopId];
    if (terminalName) {
      return terminalName;
    }
  }
  const fallback = ROUTE_DEFAULT_TERMINAL[route];
  if (fallback) {
    return fallback[direction];
  }
  return direction === 'N' ? 'Uptown' : 'Downtown';
}
