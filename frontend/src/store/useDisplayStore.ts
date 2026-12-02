import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CAROUSEL_SLIDES, DEFAULT_WALK_MINUTES } from '@/lib/stations';
import type { DataMode, StationId } from '@/types/subway';

interface DisplayStoreState {
  slideIndex: number;
  isPlaying: boolean;
  dataMode: DataMode;
  walkMinutes: Record<StationId, number>;
  setSlideIndex: (index: number) => void;
  nextSlide: () => void;
  togglePlaying: () => void;
  setDataMode: (mode: DataMode) => void;
  adjustWalkMinutes: (stationId: StationId, delta: number) => void;
}

const MIN_WALK_MINUTES = 1;
const MAX_WALK_MINUTES = 15;

export const useDisplayStore = create<DisplayStoreState>()(
  persist(
    (set) => ({
      slideIndex: 0,
      isPlaying: true,
      dataMode: 'live',
      walkMinutes: { ...DEFAULT_WALK_MINUTES },
      setSlideIndex: (index) =>
        set({
          slideIndex: ((index % CAROUSEL_SLIDES.length) + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length,
        }),
      nextSlide: () =>
        set((state) => ({
          slideIndex: (state.slideIndex + 1) % CAROUSEL_SLIDES.length,
        })),
      togglePlaying: () => set((state) => ({ isPlaying: !state.isPlaying })),
      setDataMode: (dataMode) => set({ dataMode }),
      adjustWalkMinutes: (stationId, delta) =>
        set((state) => {
          const current = state.walkMinutes[stationId];
          const next = Math.min(MAX_WALK_MINUTES, Math.max(MIN_WALK_MINUTES, current + delta));
          return {
            walkMinutes: {
              ...state.walkMinutes,
              [stationId]: next,
            },
          };
        }),
    }),
    {
      name: 'chelsea-led-walk-buffers',
      partialize: (state) => ({ walkMinutes: state.walkMinutes }),
    },
  ),
);
