import { ErrorBoundary } from 'react-error-boundary';
import { Toaster } from 'sonner';
import { CarouselControls } from '@/components/CarouselControls';
import { ErrorFallback } from '@/components/ErrorFallback';
import { LedMatrixCanvas } from '@/components/LedMatrixCanvas';
import { useArrivals } from '@/hooks/useArrivals';
import { useCarouselTimer } from '@/hooks/useCarouselTimer';

export function App() {
  useCarouselTimer();
  const { isFetching, refetch } = useArrivals();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-wall-bg px-4 py-6 text-zinc-100">
      <Toaster theme="dark" position="bottom-right" richColors />

      <main className="flex w-full max-w-5xl flex-col items-center gap-6">
        <ErrorBoundary FallbackComponent={ErrorFallback} onReset={() => void refetch()}>
          <LedMatrixCanvas />
        </ErrorBoundary>

        <CarouselControls isFetching={isFetching} onRefresh={() => void refetch()} />
      </main>
    </div>
  );
}

export default App;
