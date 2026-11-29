'use client';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html>
      <body>
        <div style={{ padding: '40px', textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
          <h2>Something went wrong!</h2>
          <p>{error?.message || 'An unexpected error occurred.'}</p>
          <button
            onClick={() => reset()}
            style={{ padding: '10px 20px', background: '#0A0A0A', color: '#fff', borderRadius: '8px', border: 'none', cursor: 'pointer', marginTop: '16px' }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
