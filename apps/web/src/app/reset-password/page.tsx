'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@amana/ui';
import { AuthCard } from '@/components/layout/auth-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LinkButton } from '@/components/ui/link-button';
import { errorMessage } from '@/lib/api';
import { authApi } from '@/lib/queries';

export default function ResetPasswordPage() {
  // next build requires a Suspense boundary around useSearchParams
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}

function ResetPassword() {
  const token = useSearchParams().get('token');
  const [password, setPassword] = useState('');
  const [repeated, setRepeated] = useState('');
  const [isDifferent, setIsDifferent] = useState(false);
  const save = useMutation({ mutationFn: (newPassword: string) => authApi.resetPassword(token ?? '', newPassword) });

  if (save.isSuccess) {
    return (
      <AuthCard title="Password changed" intro="You have been signed out on your other devices. Sign in with your new password.">
        <LinkButton href="/login" className="min-h-12 w-full">
          Sign in
        </LinkButton>
      </AuthCard>
    );
  }

  if (!token) {
    return (
      <AuthCard title="This link is not complete" intro="Open the link in the email again, or ask for a new one.">
        <LinkButton href="/forgot-password" className="min-h-12 w-full">
          Ask for a new link
        </LinkButton>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password" intro="Use at least 8 characters.">
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          setIsDifferent(password !== repeated);
          if (password === repeated) save.mutate(password);
        }}
      >
        <div>
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="repeated">New password again</Label>
          <Input
            id="repeated"
            type="password"
            required
            autoComplete="new-password"
            value={repeated}
            onChange={(event) => setRepeated(event.target.value)}
          />
        </div>
        {(isDifferent || save.isError) && (
          <p role="alert" className="text-sm text-signal">
            {isDifferent ? 'The two passwords are not the same.' : errorMessage(save.error, 'The password could not be changed. Please try again.')}{' '}
            {!isDifferent && (
              <Link href="/forgot-password" className="font-semibold underline">
                Ask for a new link
              </Link>
            )}
          </p>
        )}
        <Button type="submit" loading={save.isPending} className="min-h-12 w-full text-base">
          Save password
        </Button>
      </form>
    </AuthCard>
  );
}
