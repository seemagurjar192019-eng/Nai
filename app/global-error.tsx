'use client';

import { useEffect } from 'react';

function isChunkLoadError(error: Error | undefined): boolean {
  if (!error) return false;
  const text = `${error.name || ''} ${error.message || ''}`;
  return (
    text.includes('ChunkLoadError') ||
    text.includes('Loading chunk') ||
    text.includes('Failed to fetch dynamically imported module')
  );
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (!isChunkLoadError(error)) return;
    try {
      const key = 'ucred_chunk_reload_at';
      const last = Number(sessionStorage.getItem(key) || '0');
      const now = Date.now();
      if (!last || now - last > 10_000) {
        sessionStorage.setItem(key, String(now));
        window.location.reload();
      }
    } catch {
      // Ignore storage access issues
    }
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center p-6 bg-[#F2F2F7] text-[#0A0A0A] font-sans">
        <div className="w-full max-w-sm rounded-[28px] bg-white border border-black/10 p-6 text-center space-y-4 shadow-lg">
          <h2 className="text-lg font-extrabold">
            {isChunkLoadError(error) ? 'Updating App...' : 'Something went wrong'}
          </h2>
          <p className="text-xs text-neutral-500 leading-relaxed break-words">
            {isChunkLoadError(error)
              ? 'A newer version of Ucred is ready. Reload to refresh the latest files.'
              : error?.message || 'An unexpected error occurred.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="min-h-[42px] px-4 rounded-full bg-[#0A0A0A] text-white text-xs font-bold cursor-pointer"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[42px] px-4 rounded-full bg-neutral-100 text-[#0A0A0A] text-xs font-semibold cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
