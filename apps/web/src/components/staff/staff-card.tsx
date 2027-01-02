'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Badge, Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { staffApi, type StaffAccount } from '@/lib/staff-api';
import { readableCode } from '@/lib/status';
import { useAuthStore } from '@/store/auth';

export function StaffCard({ account, onDone }: { account: StaffAccount; onDone: () => void }) {
  const { id, name, email, phone, role, isActive, mfaEnabled } = account;
  const isSelf = useAuthStore(({ user }) => user?.id === id);
  const [isResetting, setIsResetting] = useState(false);
  const [reason, setReason] = useState('');
  const change = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; done: string }) => run(),
    onSuccess: (_result, { done }) => {
      toast.success(done);
      setIsResetting(false);
      setReason('');
    },
    onError: (error) => toast.error(errorMessage(error, 'This could not be changed. Please try again.')),
    onSettled: onDone,
  });
  const otherRole = role === 'ADMIN' ? 'FINANCE' : 'ADMIN';
  const sendLink = async () => {
    const { isEmailSent } = await staffApi.inviteAgain(id);
    if (!isEmailSent) throw new Error('The email failed');
  };

  return (
    <Card className="p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words font-sans text-lg font-semibold">
            {name} {isSelf && <span className="font-normal text-gray-600">(you)</span>}
          </h2>
          <p className="break-words text-sm text-gray-600">
            {email} · {phone}
          </p>
          <p className="mt-1 text-sm">
            {readableCode(role)} · {mfaEnabled ? 'Authenticator set up' : 'No authenticator yet'}
          </p>
        </div>
        <Badge variant={isActive ? 'success' : 'muted'}>{isActive ? 'On' : 'Off'}</Badge>
      </div>

      {isSelf ? (
        <p className="mt-3 text-sm text-gray-600">Another Admin must make changes to your account.</p>
      ) : isResetting ? (
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            change.mutate({ run: () => staffApi.resetAuthenticator(id, reason), done: `${name} can now sign in and set up a new authenticator.` });
          }}
        >
          <div>
            <Label htmlFor={`reset-${id}`}>How did you check that it is really {name}?</Label>
            <Textarea
              id={`reset-${id}`}
              required
              minLength={10}
              maxLength={500}
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
            <p className="mt-1 text-sm text-gray-600">
              Call them on a number you already know, or meet them. They are signed out everywhere. Your name and answer are recorded.
            </p>
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="ghost" disabled={change.isPending} onClick={() => setIsResetting(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={change.isPending} disabled={reason.trim().length < 10}>
              Reset authenticator
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {isActive && (
            <>
              <Button
                variant="secondary"
                size="sm"
                className="min-h-11"
                disabled={change.isPending}
                onClick={() =>
                  window.confirm(`Change ${name} to ${readableCode(otherRole)}?`) &&
                  change.mutate({ run: () => staffApi.setRole(id, otherRole), done: `${name} is now ${readableCode(otherRole)}.` })
                }
              >
                Change to {readableCode(otherRole)}
              </Button>
              {mfaEnabled ? (
                <Button variant="secondary" size="sm" className="min-h-11" disabled={change.isPending} onClick={() => setIsResetting(true)}>
                  Lost phone
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  className="min-h-11"
                  disabled={change.isPending}
                  onClick={() => change.mutate({ run: sendLink, done: `${name} has a new link by email.` })}
                >
                  Send link again
                </Button>
              )}
            </>
          )}
          <Button
            variant={isActive ? 'danger' : 'secondary'}
            size="sm"
            className="min-h-11"
            disabled={change.isPending}
            onClick={() =>
              window.confirm(isActive ? `Switch off the account of ${name}? They are signed out straight away.` : `Switch the account of ${name} on again?`) &&
              change.mutate({ run: () => staffApi.setActive(id, !isActive), done: isActive ? 'The account is off.' : 'The account is on.' })
            }
          >
            {isActive ? 'Switch off' : 'Switch on'}
          </Button>
        </div>
      )}
    </Card>
  );
}
