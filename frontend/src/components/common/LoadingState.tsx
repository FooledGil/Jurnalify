import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
  compact?: boolean;
}

export function LoadingState({
  message = 'Memuat data...',
  compact = false
}: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-8' : 'min-h-[260px] py-12'
      }`}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-[#1B1C20] text-[#6EA1FF]">
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      </div>
      <p className="mt-3 text-sm font-medium text-zinc-400">{message}</p>
    </div>
  );
}
