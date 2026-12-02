export type StationId = 'A30' | '130' | 'D18';

export type FeedKey = 'ace' | '1234567' | 'bdfm';

export type DirectionKey = 'N' | 'S';

export interface StationMeta {
  id: StationId;
  name: string;
  label: string;
  feed: FeedKey;
  feedUrl: string;
}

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
  feed: FeedKey;
  uptown: ArrivalItem[];
  downtown: ArrivalItem[];
}

export interface ArrivalsApiResponse {
  updatedAt: number;
  mode: 'live' | 'mock';
  stations: Record<StationId, StationArrivals>;
}
