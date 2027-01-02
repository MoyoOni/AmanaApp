import type { Metadata } from 'next';
import Link from 'next/link';
import { MAX_UPLOAD_MB } from '@amana/core';
import { AccountLink } from '@/components/layout/account-link';

export const metadata: Metadata = { title: 'Help – Amana' };

// Only what the app does today. Change an answer together with the rule it describes.
const SECTIONS = [
  {
    title: 'For buyers',
    questions: [
      {
        question: 'How do I ask for something?',
        answer: 'Create a request and describe what you need and where it should go. You can also start from a ready-made bundle. You can change a request until we start to review it.',
      },
      {
        question: 'Can I send a list or a photo?',
        answer: `Yes. Add a PDF, photo, Excel file or WhatsApp export to your request, up to ${MAX_UPLOAD_MB} MB each.`,
      },
      {
        question: 'Who chooses the vendors?',
        answer: 'Our team invites approved vendors, checks their quotes and shows you up to three. You choose the one you want, ask for changes, or reject a quote and tell us why.',
      },
      {
        question: 'What does Amana cost me?',
        answer: 'You pay the price on the quote. Our 5% fee comes out of what the vendor receives.',
      },
      {
        question: 'Where is my money before delivery?',
        answer: 'Amana holds it. The vendor is paid only after our team has checked proof of the delivery, such as a photo or a signed note.',
      },
      {
        question: 'Can I cancel?',
        answer: 'Yes, until you pay. Open the request or order and choose Cancel. After you have paid, write to us from your order page.',
      },
      {
        question: 'I have paid, but my order still says it is waiting. What now?',
        answer: 'Please do not pay again. Your order changes to Paid when Paystack confirms the payment to us. If it takes long, write to us from your order page.',
      },
      {
        question: 'Something is missing, damaged or late. What can I do?',
        answer: 'Open the order and choose “Report a problem”. Add photos if you have them. The vendor is not paid while we look into it. We then decide what happens, such as a replacement or a refund, and you can read the decision on the order.',
      },
      {
        question: 'How will I know when something changes?',
        answer: 'Open Updates, the bell at the top of the page on a phone. The number beside it shows what is new.',
      },
      {
        question: 'How do I reach Amana about an order?',
        answer: 'Open the order and write under “Messages with Amana”. Our team replies there.',
      },
      {
        question: 'What if I lose my connection?',
        answer: 'Keep writing. A request you make offline stays on your phone and is sent when you are connected again.',
      },
    ],
  },
  {
    title: 'For vendors',
    questions: [
      {
        question: 'How do I become a vendor?',
        answer: 'Choose “Apply as a vendor” on the front page. You need your CAC number and certificate, your tax number, an ID of the contact person, and two businesses we can call. Use a separate account if you also buy through Amana.',
      },
      {
        question: 'How do I get work?',
        answer: 'When a request fits you, we invite you to quote. It appears on your Home page with the date you should reply by.',
      },
      {
        question: 'When should I start an order?',
        answer: 'Only after your order says the buyer has paid. Before that, please do not deliver anything.',
      },
      {
        question: 'When and how am I paid?',
        answer: 'After our team approves the delivery, we send the order total minus our 5% fee to your bank account. If the buyer was refunded for part of the order, the fee and your payment are worked out from what is left.',
      },
      {
        question: 'What happens when there is a problem with an order?',
        answer: 'The order and your payment wait while we look into it. Open the order to read what was reported, tell us your side and add photos. You can also report a problem yourself there.',
      },
      {
        question: 'How do I add or change my bank account?',
        answer: 'Open Profile and save your bank details with your password. We then call the phone number on your account to confirm them. Until we have, we do not send payments to you.',
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="min-h-screen">
      <div className="bg-primary text-white">
        <header className="mx-auto flex max-w-5xl items-center justify-between px-5 pt-4 lg:px-10">
          <Link href="/" className="font-display text-3xl font-extrabold uppercase leading-none">
            Amana
          </Link>
          <AccountLink />
        </header>
        <div className="mx-auto max-w-5xl px-5 pb-8 pt-6 lg:px-10 lg:pb-12">
          <h1 className="text-5xl font-extrabold leading-[0.95] lg:text-7xl lg:leading-[0.95]">Help</h1>
          <p className="mt-3 max-w-[60ch] text-white/90">How requests, payments and deliveries work on Amana.</p>
        </div>
      </div>
      <main className="mx-auto max-w-5xl space-y-10 px-5 py-8 lg:px-10 lg:py-12">
        {SECTIONS.map(({ title, questions }) => (
          <section key={title}>
            <h2 className="mb-3 text-3xl font-extrabold">{title}</h2>
            <div className="divide-y-2 divide-surface rounded-lg bg-white">
              {questions.map(({ question, answer }) => (
                <details key={question} className="px-4 sm:px-6">
                  <summary className="min-h-11 cursor-pointer py-3 text-lg font-semibold">{question}</summary>
                  <p className="max-w-[65ch] pb-4 text-gray-700">{answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
