import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { FallbackProps } from 'react-error-boundary';

export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const message = error instanceof Error ? error.message : 'Unexpected rendering error';

  return (
    <div
      role="alert"
      className="rounded-xl border border-red-800 bg-zinc-900 p-6 text-zinc-100 shadow-lg"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-led-red" aria-hidden="true" />
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">
            LED Sign Display Encountered an Error
          </h2>
          <p className="font-led text-sm text-zinc-300">{message}</p>
          <button
            type="button"
            onClick={resetErrorBoundary}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-led-amber"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Retry Display
          </button>
        </div>
      </div>
    </div>
  );
}
