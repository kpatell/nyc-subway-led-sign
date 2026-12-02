import type { ArrivalItem, ArrivalsResponse } from '@/types/subway';

function buildItems(
  nowSec: number,
  entries: ReadonlyArray<{ route: string; destination: string; minutes: number }>,
): ArrivalItem[] {
  return entries.map((entry) => ({
    route: entry.route,
    destination: entry.destination,
    minutes: entry.minutes,
    arrivalTime: nowSec + entry.minutes * 60,
  }));
}

export function buildSimulatedArrivals(): ArrivalsResponse {
  const nowSec = Math.floor(Date.now() / 1000);

  return {
    updatedAt: nowSec,
    mode: 'mock',
    stations: {
      A30: {
        id: 'A30',
        name: '23 ST - 8 AV',
        label: '23 & 8',
        feed: 'ace',
        uptown: buildItems(nowSec, [
          { route: 'C', destination: '168 St', minutes: 2 },
          { route: 'E', destination: 'Jamaica Center', minutes: 5 },
          { route: 'C', destination: '168 St', minutes: 9 },
          { route: 'A', destination: 'Inwood-207 St', minutes: 14 },
        ]),
        downtown: buildItems(nowSec, [
          { route: 'E', destination: 'World Trade Ctr', minutes: 1 },
          { route: 'C', destination: 'Euclid Av', minutes: 6 },
          { route: 'E', destination: 'World Trade Ctr', minutes: 12 },
          { route: 'A', destination: 'Far Rockaway', minutes: 16 },
        ]),
      },
      '130': {
        id: '130',
        name: '23 ST - 7 AV',
        label: '23 & 7',
        feed: '1234567',
        uptown: buildItems(nowSec, [
          { route: '1', destination: 'Van Cortlandt Pk', minutes: 1 },
          { route: '1', destination: 'Van Cortlandt Pk', minutes: 4 },
          { route: '1', destination: 'Van Cortlandt Pk', minutes: 10 },
        ]),
        downtown: buildItems(nowSec, [
          { route: '1', destination: 'South Ferry', minutes: 2 },
          { route: '1', destination: 'South Ferry', minutes: 7 },
          { route: '2', destination: 'Flatbush Av', minutes: 13 },
        ]),
      },
      D18: {
        id: 'D18',
        name: '23 ST - 6 AV',
        label: '23 & 6',
        feed: 'bdfm',
        uptown: buildItems(nowSec, [
          { route: 'F', destination: 'Jamaica-179 St', minutes: 3 },
          { route: 'M', destination: 'Forest Hills-71', minutes: 7 },
          { route: 'F', destination: 'Jamaica-179 St', minutes: 11 },
        ]),
        downtown: buildItems(nowSec, [
          { route: 'M', destination: 'Metropolitan Av', minutes: 4 },
          { route: 'F', destination: 'Coney Island', minutes: 8 },
          { route: 'F', destination: 'Coney Island', minutes: 15 },
        ]),
      },
    },
  };
}
