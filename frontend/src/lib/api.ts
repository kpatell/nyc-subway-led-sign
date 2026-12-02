import { toast } from 'sonner';
import type { ArrivalsResponse } from '@/types/subway';

const LIVE_PROXY_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/arrivals';

interface ErrorPayload {
  error?: string;
}

export async function fetchLiveArrivals(signal?: AbortSignal): Promise<ArrivalsResponse> {
  try {
    const response = await fetch(LIVE_PROXY_URL, { signal });
    if (!response.ok) {
      let message = `MTA proxy returned HTTP ${response.status}`;
      try {
        const payload = (await response.json()) as ErrorPayload;
        if (payload.error) {
          message = payload.error;
        }
      } catch {
        // Ignore JSON parse failures on non-JSON error payloads
      }
      throw new Error(message);
    }

    return (await response.json()) as ArrivalsResponse;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    const message = error instanceof Error ? error.message : 'Unable to reach MTA proxy';
    toast.error(`Live MTA Proxy: ${message}`);
    throw error instanceof Error ? error : new Error(message);
  }
}
