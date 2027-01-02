'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@amana/ui';
import { AuthCard } from '@/components/layout/auth-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LinkButton } from '@/components/ui/link-button';
import { errorMessage } from '@/lib/api';
import { authApi } from '@/lib/queries';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const ask = useMutation({ mutationFn: () => authApi.forgotPassword(email.trim()) });

  if (ask.isSuccess) {
    return (
      <AuthCard
        title="Check your email"
        intro={`If ${email.trim()} has an Amana account, a link to choose a new password is on its way. It works once, for 30 minutes. Look in your spam folder too.`}
      >
        <LinkButton href="/login" className="min-h-12 w-full">
          Back to sign in
        </LinkButton>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot your password?" intro="Enter your email and we will send you a link to choose a new one.">
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          ask.mutate();
        }}
      >
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        {ask.isError && (
          <p role="alert" className="text-sm text-signal">
            {errorMessage(ask.error, 'The link could not be sent. Please try again.')}
          </p>
        )}
        <Button type="submit" loading={ask.isPending} className="min-h-12 w-full text-base">
          Send the link
        </Button>
      </form>
      <p className="mt-4 text-center">
        <Link href="/login" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:text-primary-dark">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
