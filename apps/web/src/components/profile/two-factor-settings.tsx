'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { UserRole } from '@amana/core';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/lib/api';
import { authApi } from '@/lib/queries';
import type { UserProfile } from '@/types';

export function TwoFactorSettings({ profile }: { profile: UserProfile }) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [code, setCode] = useState('');
  const isOn = profile.mfaEnabled;
  const isRequired = profile.role === UserRole.ADMIN || profile.role === UserRole.FINANCE;

  const start = useMutation({
    mutationFn: async () => {
      // An expired session is renewed on /auth/me, but not on the other sign-in routes
      await authApi.me();
      return isOn ? null : authApi.startMfa();
    },
    onSuccess: () => setIsOpen(true),
    onError: (error) => toast.error(errorMessage(error, 'Two-factor settings could not be opened. Please try again.')),
  });

  const save = useMutation({
    mutationFn: async () => {
      await authApi.me();
      await (isOn ? authApi.disableMfa(code) : authApi.confirmMfa(code));
    },
    onSuccess: async () => {
      toast.success(isOn ? 'Two-factor authentication is off.' : 'Two-factor authentication is on.');
      close();
      await queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (error) => toast.error(errorMessage(error, 'The code could not be checked. Please try again.')),
  });

  const close = () => {
    setIsOpen(false);
    setCode('');
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-2xl font-bold">Two-factor authentication</h3>
          <p className="text-sm text-gray-600">
            {isOn
              ? 'On. We ask for a code from your authenticator app when you sign in.'
              : 'Off. Turn it on to protect your account with a code from your phone.'}
          </p>
          {isRequired && <p className="mt-1 text-sm text-gray-600">Your role requires it, so it cannot be turned off.</p>}
        </div>
        {!isOpen && !isRequired && (
          <Button variant="secondary" loading={start.isPending} onClick={() => start.mutate()}>
            {isOn ? 'Turn off' : 'Turn on'}
          </Button>
        )}
      </div>

      {isOpen && (
        <form
          className="mt-6 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          {!isOn && start.data && (
            <div className="text-center">
              <p className="text-sm text-gray-600">Scan this code with an authenticator app.</p>
              <img src={start.data.qrCodeDataUrl} alt="QR code for your authenticator app" className="mx-auto my-4" />
              <p className="text-sm text-gray-500">
                Can&apos;t scan it? Enter this key instead:
                <span className="block font-mono break-all text-gray-900 mt-1">{start.data.secret}</span>
              </p>
            </div>
          )}
          <div>
            <Label htmlFor="mfaCode">6-digit code from your authenticator app</Label>
            <Input
              id="mfaCode"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={save.isPending} disabled={code.length !== 6}>
              {isOn ? 'Turn off' : 'Turn on'}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
