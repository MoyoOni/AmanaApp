import Link from 'next/link';

import { LinkButton } from '@/components/ui/link-button';

const STEPS = [
  { title: 'Tell us what you need', text: 'Describe your project, or start from a ready-made bundle.' },
  { title: 'Compare curated quotes', text: 'Our team reviews your request and brings you quotes from vetted vendors.' },
  { title: 'Pay into secure escrow', text: 'Approve the quote you want. Your money is held, not sent straight to the vendor.' },
  { title: 'Receive your delivery', text: 'The vendor is paid only after delivery is verified.' },
];

const CATEGORIES = ['Construction', 'AV & Sound', 'Solar & Power', 'Retail Fit-out'];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <div className="bg-primary text-white">
        <header className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-4 lg:px-10">
          <span className="font-display text-3xl font-extrabold uppercase leading-none">Amana</span>
          <Link href="/login" className="inline-flex min-h-11 items-center px-2 font-semibold hover:underline">
            Sign In
          </Link>
        </header>
        <section className="mx-auto max-w-5xl px-5 pb-12 pt-10 lg:px-10 lg:pb-20 lg:pt-20">
          <h1 className="max-w-[14ch] text-6xl font-extrabold leading-[0.92] lg:text-8xl lg:leading-[0.92]">Trusted procurement for Nigerian businesses</h1>
          <p className="mt-5 max-w-[52ch] text-lg text-white/90">
            For businesses, contractors, churches, clinics and schools. Your money is held until delivery is verified.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <LinkButton href="/requests/new" variant="accent" className="min-h-14 font-display text-2xl font-bold sm:px-10">
              Create Request
            </LinkButton>
            <LinkButton href="/bundles" className="min-h-14 border-2 border-white text-lg">
              Browse Bundles
            </LinkButton>
          </div>
        </section>
        <ul className="mx-auto grid max-w-5xl grid-cols-2 gap-x-5 px-5 font-display text-2xl font-bold lg:grid-cols-4 lg:px-10" aria-label="What we supply">
          {CATEGORIES.map((category) => (
            <li key={category} className="border-t-2 border-white/40 py-3">
              {category}
            </li>
          ))}
        </ul>
      </div>
      <main className="mx-auto max-w-5xl px-5 py-12 lg:px-10 lg:py-20">
        <h2 className="text-4xl font-extrabold lg:text-5xl">How Amana works</h2>
        <ol className="mt-6 divide-y-2 divide-surface overflow-hidden rounded-lg bg-white">
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className="flex items-stretch">
              <span
                className="flex w-20 shrink-0 items-center justify-center bg-primary font-display text-5xl font-extrabold text-white lg:w-28"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <div className="p-4 lg:px-6 lg:py-5">
                <h3 className="font-display text-2xl font-bold leading-tight">{title}</h3>
                <p className="mt-1 max-w-[60ch] text-gray-600">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-8">
          New to Amana?{' '}
          <Link href="/signup" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
            Create an account
          </Link>{' '}
          or{' '}
          <Link href="/help" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
            read how it works
          </Link>
        </p>
        <p>
          Do you supply goods or services?{' '}
          <Link href="/apply" className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4">
            Apply as a vendor
          </Link>
        </p>
      </main>
    </div>
  );
}
