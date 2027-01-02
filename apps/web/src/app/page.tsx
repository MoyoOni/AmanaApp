import Link from 'next/link';

const STEPS = [
  { title: 'Tell us what you need', text: 'Describe your project, or start from a ready-made bundle.' },
  { title: 'Compare curated quotes', text: 'Our team reviews your request and brings you quotes from vetted vendors.' },
  { title: 'Pay into secure escrow', text: 'Approve the quote you want. Your money is held, not sent straight to the vendor.' },
  { title: 'Receive your delivery', text: 'The vendor is paid only after delivery is verified.' },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-4xl items-center justify-between p-4 sm:p-6">
        <span className="text-xl font-bold text-primary">Amana</span>
        <Link href="/login" className="inline-flex min-h-11 items-center px-3 font-semibold text-primary hover:underline">
          Sign In
        </Link>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-16 sm:px-6">
        <section className="py-10 text-center">
          <h1 className="text-3xl font-bold text-primary sm:text-4xl">Trusted procurement for Nigerian businesses</h1>
          <p className="mx-auto mt-4 max-w-xl text-gray-600">
            Construction, AV and sound, solar and power, and retail fit-outs for businesses, contractors, churches, clinics and
            schools.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/requests/new" className="rounded-lg bg-primary px-6 py-3 font-semibold text-white hover:bg-primary-dark">
              Create Request
            </Link>
            <Link href="/bundles" className="rounded-lg border-2 border-primary px-6 py-3 font-semibold text-primary hover:bg-blue-50">
              Browse Bundles
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-gray-600">
            <li>🔒 Secure Escrow</li>
            <li>✅ Vetted Vendors</li>
            <li>📦 Tracked Delivery</li>
          </ul>
        </section>
        <section aria-labelledby="how">
          <h2 id="how" className="text-center text-2xl font-semibold">
            How Amana works
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="flex gap-4 rounded-xl border border-border bg-white p-5">
                <span
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-gray-600">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-center text-sm text-gray-600">
            New to Amana?{' '}
            <Link href="/signup" className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
