import { useEffect } from 'react';
import { useDisplayStore } from '@/store/useDisplayStore';

const SLIDE_INTERVAL_MS = 6_000;

export function useCarouselTimer() {
  const isPlaying = useDisplayStore((state) => state.isPlaying);
  const nextSlide = useDisplayStore((state) => state.nextSlide);

  useEffect(() => {
    if (!isPlaying) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      nextSlide();
    }, SLIDE_INTERVAL_MS);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isPlaying, nextSlide]);
}
