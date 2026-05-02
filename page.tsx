'use client';

import { useState } from 'react';
import { Header } from '@/components/layout/header';
import { Card } from '@/components/ui/card';
import { ChevronDown, ChevronUp, Mail, Phone, MessageCircle } from 'lucide-react';

const FAQ_DATA = [
  {
    category: "General & Trust",
    questions: [
      {
        q: "What is Amana?",
        a: "Amana is a managed procurement marketplace designed for Nigerian businesses, contractors, and institutions. We act as your trusted partner (Merchant of Record) to source, verify, and deliver high-value goods like construction materials, solar power, and AV equipment."
      },
      {
        q: "How does Amana ensure vendor quality?",
        a: "All vendors on Amana go through a strict vetting process. We verify their business registration (CAC/TIN), track their past performance, and assign them tiers based on their on-time delivery rate and product quality. You never have to worry about fake goods or unverified suppliers."
      }
    ]
  },
  {
    category: "Payments & Escrow Protection",
    questions: [
      {
        q: "How does Amana Escrow work?",
        a: "This is our core promise to you. When you approve a quote, you pay the funds securely into Amana's Escrow account. We hold the money safely and notify the vendor to fulfill the order. The vendor only gets paid AFTER you verify that the goods were delivered exactly as requested."
      },
      {
        q: "What payment methods are supported?",
        a: "We support Bank Transfers, Credit/Debit Cards, and selected Mobile Money options via our secure, CBN-licensed payment partners (Paystack and Flutterwave)."
      }
    ]
  },
  {
    category: "Orders, Delivery & Disputes",
    questions: [
      {
        q: "What happens if my delivery is damaged or incorrect?",
        a: "Do not accept the delivery in the app. You can instantly raise a Dispute. Because your funds are fully protected in Escrow, we will freeze the vendor's payout. Our Operations team will step in to mediate and secure a replacement, partial refund, or full refund depending on the situation."
      },
      {
        q: "How long does it take to get a quote?",
        a: "For standard requests and bundles, our Service Level Agreement (SLA) guarantees curated, competitive quotes from vetted vendors within 24 business hours."
      },
      {
        q: "Can I request custom items not listed in bundles?",
        a: "Absolutely. You can upload your own Bill of Quantities (BOQ), PDF specifications, or even screenshots of what you need. Our sourcing team will normalize your request and find the right vendors for you."
      }
    ]
  }
];

export default function SupportPage() {
  const [openIndex, setOpenIndex] = useState<string | null>(null);

  const toggleFaq = (index: string) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto pb-24 animate-in fade-in duration-500">
      <Header title="Support & FAQ" />

      {/* Quick Contact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10 mt-6">
        <Card className="p-6 flex flex-col items-center text-center hover:shadow-md transition-shadow cursor-pointer">
          <div className="bg-blue-100 p-3 rounded-full mb-4">
            <Phone className="w-6 h-6 text-blue-600" />
          </div>
          <h3 className="font-semibold text-gray-900">Call Us</h3>
          <p className="text-sm text-gray-500 mt-1">0800 AMANA NG</p>
        </Card>
        
        <Card className="p-6 flex flex-col items-center text-center hover:shadow-md transition-shadow cursor-pointer">
          <div className="bg-green-100 p-3 rounded-full mb-4">
            <MessageCircle className="w-6 h-6 text-green-600" />
          </div>
          <h3 className="font-semibold text-gray-900">WhatsApp</h3>
          <p className="text-sm text-gray-500 mt-1">Chat with an Agent</p>
        </Card>
        
        <Card className="p-6 flex flex-col items-center text-center hover:shadow-md transition-shadow cursor-pointer">
          <div className="bg-purple-100 p-3 rounded-full mb-4">
            <Mail className="w-6 h-6 text-purple-600" />
          </div>
          <h3 className="font-semibold text-gray-900">Email</h3>
          <p className="text-sm text-gray-500 mt-1">support@amana.ng</p>
        </Card>
      </div>

      {/* FAQ Accordion */}
      <div className="space-y-8">
        {FAQ_DATA.map((section, sIdx) => (
          <div key={sIdx} className="space-y-4">
            <h2 className="text-xl font-bold text-gray-900">{section.category}</h2>
            <div className="space-y-3">
              {section.questions.map((faq, qIdx) => {
                const id = `${sIdx}-${qIdx}`;
                const isOpen = openIndex === id;
                return (
                  <Card 
                    key={qIdx} 
                    className="overflow-hidden cursor-pointer border-gray-200 hover:border-blue-300 transition-colors"
                    onClick={() => toggleFaq(id)}
                  >
                    <div className="p-5 flex justify-between items-center bg-white">
                      <h3 className="font-medium text-gray-900 pr-8">{faq.q}</h3>
                      <div className="flex-shrink-0">
                        {isOpen ? (
                          <ChevronUp className="w-5 h-5 text-gray-500" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-gray-500" />
                        )}
                      </div>
                    </div>
                    {isOpen && (
                      <div className="p-5 pt-0 bg-white text-gray-600 leading-relaxed animate-in slide-in-from-top-2">
                        {faq.a}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}