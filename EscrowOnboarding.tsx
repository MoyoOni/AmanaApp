'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@amana/ui';
import { ShieldCheck, FileText, Truck, CheckCircle } from 'lucide-react';

const ONBOARDING_STEPS = [
  {
    title: "Welcome to Amana",
    description: "Your trusted partner for business and project procurement. We handle the friction so you can focus on building.",
    icon: <CheckCircle className="w-12 h-12 text-blue-600 mb-4" />
  },
  {
    title: "1. Request & Compare",
    description: "Submit a procurement request with your specifications. We'll source curated quotes from our network of strictly vetted vendors.",
    icon: <FileText className="w-12 h-12 text-blue-600 mb-4" />
  },
  {
    title: "2. Secure Escrow Protection",
    description: "This is our core promise. When you approve a quote, your payment is held securely in Amana Escrow. The vendor does not get paid yet.",
    icon: <ShieldCheck className="w-12 h-12 text-green-600 mb-4" />
  },
  {
    title: "3. Delivery & Payout",
    description: "Your funds are only released to the vendor AFTER you verify that the goods or services were delivered to your exact specifications.",
    icon: <Truck className="w-12 h-12 text-blue-600 mb-4" />
  }
];

export function EscrowOnboarding() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    // Check if the user has already seen the onboarding walkthrough
    const hasCompletedOnboarding = localStorage.getItem('amana_onboarding_completed');
    if (!hasCompletedOnboarding) {
      setIsOpen(true);
    }
  }, []);

  const handleNext = () => {
    if (currentStep < ONBOARDING_STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = () => {
    localStorage.setItem('amana_onboarding_completed', 'true');
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <Card className="w-full max-w-lg p-8 relative animate-in fade-in zoom-in duration-300 shadow-2xl border-none">
        <div className="flex flex-col items-center text-center">
          {ONBOARDING_STEPS[currentStep].icon}
          
          <h2 className="text-2xl font-bold text-gray-900 mb-3">
            {ONBOARDING_STEPS[currentStep].title}
          </h2>
          
          <p className="text-gray-600 mb-8 min-h-[4rem]">
            {ONBOARDING_STEPS[currentStep].description}
          </p>

          <div className="flex gap-2 mb-8">
            {ONBOARDING_STEPS.map((_, index) => (
              <div 
                key={index} 
                className={`h-2 rounded-full transition-all duration-300 ${
                  index === currentStep ? 'w-8 bg-blue-600' : 'w-2 bg-gray-200'
                }`}
              />
            ))}
          </div>

          <div className="flex w-full gap-3">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={handleComplete}
            >
              Skip
            </Button>
            <Button 
              className="flex-1"
              onClick={handleNext}
            >
              {currentStep === ONBOARDING_STEPS.length - 1 ? 'Get Started' : 'Next'}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}