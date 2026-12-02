import { useEffect, useRef } from 'react';
import { useArrivals } from '@/hooks/useArrivals';
import { buildMatrixGrid, paintMatrixCanvas } from '@/lib/matrixRenderer';
import { CAROUSEL_SLIDES, filterCatchableTrains } from '@/lib/stations';
import { useDisplayStore } from '@/store/useDisplayStore';

export function LedMatrixCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const slideIndex = useDisplayStore((state) => state.slideIndex);
  const walkMinutesMap = useDisplayStore((state) => state.walkMinutes);
  const { data, isPending, isError } = useArrivals();

  const slide = CAROUSEL_SLIDES[slideIndex] ?? CAROUSEL_SLIDES[0]!;
  const walkMinutes = walkMinutesMap[slide.stationId];
  const stationData = data?.stations[slide.stationId];
  const rawArrivals = stationData ? stationData[slide.direction] : [];
  const catchableTrains = filterCatchableTrains(rawArrivals, walkMinutes);

  let statusMessage: string | undefined;
  if (isPending && !data) {
    statusMessage = 'LOADING FEED...';
  } else if (isError && !data) {
    statusMessage = 'MTA PROXY OFFLINE';
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return undefined;
    }

    const draw = () => {
      const grid = buildMatrixGrid({
        stationName: slide.stationName,
        direction: slide.direction,
        walkMinutes,
        trains: catchableTrains,
        statusMessage,
      });
      paintMatrixCanvas(canvas, grid);
    };

    draw();

    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
    };
  }, [slide.stationName, slide.direction, walkMinutes, catchableTrains, statusMessage]);

  return (
    <section
      aria-label={`${slide.stationName} ${slide.direction} LED arrival matrix`}
      className="w-full max-w-5xl"
    >
      <div className="walnut-frame rounded-3xl p-4 sm:p-6">
        <div className="walnut-recess overflow-hidden rounded-xl p-2 sm:p-3">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={`${slide.stationName} ${slide.direction} walk ${walkMinutes} minutes`}
            className="led-canvas-aspect block w-full rounded-md"
          />
        </div>
      </div>
    </section>
  );
}
