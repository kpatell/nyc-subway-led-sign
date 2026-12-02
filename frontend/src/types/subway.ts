export type StationId = 'A30' | '130' | 'D18';

export type Direction = 'uptown' | 'downtown';

export type DataMode = 'live' | 'simulation';

export interface ArrivalItem {
  route: string;
  destination: string;
  minutes: number;
  arrivalTime: number;
}

export interface StationArrivals {
  id: StationId;
  name: string;
  label: string;
  feed: string;
  uptown: ArrivalItem[];
  downtown: ArrivalItem[];
}

export interface ArrivalsResponse {
  updatedAt: number;
  mode: 'live' | 'mock';
  stations: Record<StationId, StationArrivals>;
}

export interface SlideConfig {
  index: number;
  stationId: StationId;
  stationName: string;
  shortLabel: string;
  direction: Direction;
}
