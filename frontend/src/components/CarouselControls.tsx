import { Minus, Pause, Play, Plus, Radio, RefreshCw } from 'lucide-react';
import { CAROUSEL_SLIDES } from '@/lib/stations';
import { useDisplayStore } from '@/store/useDisplayStore';
import type { StationId } from '@/types/subway';

interface CarouselControlsProps {
  isFetching: boolean;
  onRefresh: () => void;
}

const WALK_STATIONS: ReadonlyArray<{ id: StationId; label: string }> = [
  { id: 'A30', label: '23&8' },
  { id: '130', label: '23&7' },
  { id: 'D18', label: '23&6' },
];

export function CarouselControls({ isFetching, onRefresh }: CarouselControlsProps) {
  const slideIndex = useDisplayStore((state) => state.slideIndex);
  const isPlaying = useDisplayStore((state) => state.isPlaying);
  const dataMode = useDisplayStore((state) => state.dataMode);
  const walkMinutes = useDisplayStore((state) => state.walkMinutes);
  const setSlideIndex = useDisplayStore((state) => state.setSlideIndex);
  const togglePlaying = useDisplayStore((state) => state.togglePlaying);
  const setDataMode = useDisplayStore((state) => state.setDataMode);
  const adjustWalkMinutes = useDisplayStore((state) => state.adjustWalkMinutes);

  const isSimulation = dataMode === 'simulation';

  return (
    <div className="flex w-full max-w-5xl flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-zinc-200">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Slide selector">
          {CAROUSEL_SLIDES.map((slide) => {
            const active = slide.index === slideIndex;
            const arrow = slide.direction === 'uptown' ? '▲' : '▼';
            return (
              <button
                key={`${slide.stationId}-${slide.direction}`}
                type="button"
                onClick={() => setSlideIndex(slide.index)}
                aria-pressed={active}
                aria-label={`Slide ${slide.index + 1}: ${slide.shortLabel} ${slide.direction}`}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-led-amber ${
                  active
                    ? 'border-led-amber bg-zinc-800 text-led-amber'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-400 hover:border-zinc-500 hover:bg-zinc-800 hover:text-zinc-100'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${active ? 'bg-led-amber' : 'bg-zinc-600'}`} />
                <span>{slide.shortLabel}</span>
                <span>{arrow}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={togglePlaying}
            aria-pressed={isPlaying}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-led-amber"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDataMode(isSimulation ? 'live' : 'simulation')}
            aria-pressed={isSimulation}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-led-amber ${
              isSimulation
                ? 'border-amber-600 bg-amber-950 text-led-amber hover:bg-amber-900'
                : 'border-emerald-700 bg-emerald-950 text-led-green hover:bg-emerald-900'
            }`}
          >
            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSimulation ? 'Simulation Mode' : 'Live MTA Proxy'}</span>
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching || isSimulation}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-led-amber disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold uppercase tracking-wider text-zinc-400">Walk Buffer</span>
          {WALK_STATIONS.map((st) => (
            <div
              key={st.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1"
            >
              <span className="font-led text-zinc-300">{st.label}</span>
              <button
                type="button"
                aria-label={`Decrease walk time for ${st.label}`}
                onClick={() => adjustWalkMinutes(st.id, -1)}
                className="rounded p-0.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-led-amber"
              >
                <Minus className="h-3 w-3" aria-hidden="true" />
              </button>
              <span className="w-6 text-center font-led font-bold text-sky-300">
                {walkMinutes[st.id]}m
              </span>
              <button
                type="button"
                aria-label={`Increase walk time for ${st.label}`}
                onClick={() => adjustWalkMinutes(st.id, 1)}
                className="rounded p-0.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-led-amber"
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 font-led text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-led-green" /> Leave now
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-led-amber" /> Approaching
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-led-white" /> Later
          </span>
        </div>
      </div>
    </div>
  );
}
