import { useQuery } from '@tanstack/react-query';
import { fetchLiveArrivals } from '@/lib/api';
import { buildSimulatedArrivals } from '@/lib/simulatedFeed';
import { useDisplayStore } from '@/store/useDisplayStore';

const LIVE_POLL_INTERVAL_MS = 15_000;

export function useArrivals() {
  const dataMode = useDisplayStore((state) => state.dataMode);

  return useQuery({
    queryKey: ['arrivals', dataMode],
    queryFn: ({ signal }) => {
      if (dataMode === 'simulation') {
        return Promise.resolve(buildSimulatedArrivals());
      }
      return fetchLiveArrivals(signal);
    },
    refetchInterval: dataMode === 'live' ? LIVE_POLL_INTERVAL_MS : false,
    staleTime: 10_000,
    retry: 1,
  });
}
