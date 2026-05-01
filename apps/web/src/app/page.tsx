export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="text-center max-w-md">
        <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--color-primary)' }}>
          Amana
        </h1>
        <p className="text-gray-600 mb-8">Trusted procurement for Nigerian businesses.</p>
        <div className="flex gap-3 justify-center flex-wrap">
          <a
            href="/requests/new"
            className="px-6 py-3 rounded-lg text-white font-semibold"
            style={{ background: 'var(--color-primary)' }}
          >
            Create Request
          </a>
          <a
            href="/bundles"
            className="px-6 py-3 rounded-lg font-semibold border-2"
            style={{ borderColor: 'var(--color-primary)', color: 'var(--color-primary)' }}
          >
            Browse Bundles
          </a>
        </div>
        <div className="mt-8 flex gap-6 justify-center text-sm text-gray-500">
          <span>🔒 Secure Escrow</span>
          <span>✅ Vetted Vendors</span>
          <span>📦 Tracked Delivery</span>
        </div>
      </div>
    </main>
  );
}
