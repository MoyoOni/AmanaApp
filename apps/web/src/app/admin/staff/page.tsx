'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { StaffCard } from '@/components/staff/staff-card';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadState } from '@/components/ui/load-state';
import { Select } from '@/components/ui/select';
import { errorMessage } from '@/lib/api';
import { staffApi, type StaffRole } from '@/lib/staff-api';
import { useIsAdmin } from '@/store/auth';

const STAFF_ROLES = [
  { value: 'ADMIN', label: 'Admin: requests, vendors, orders, disputes' },
  { value: 'FINANCE', label: 'Finance: refunds, payouts, bank details' },
];

const EMPTY = { name: '', email: '', phone: '', role: '' };

export default function AdminStaffPage() {
  const isAdmin = useIsAdmin();
  const { data: staff, isLoading, refetch } = useQuery({
    queryKey: ['admin', 'staff'],
    queryFn: staffApi.list,
    enabled: isAdmin,
    refetchOnMount: 'always',
  });

  if (!isAdmin) return <Card className="p-6">Only an Admin can manage staff accounts.</Card>;
  if (!staff) return <LoadState isLoading={isLoading} what="the staff accounts" onRetry={refetch} />;

  const admins = staff.filter(({ role, isActive }) => role === 'ADMIN' && isActive).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-extrabold leading-none">Staff</h1>
        <p className="mt-2 text-gray-600">Who can work in Amana, and what they can do</p>
      </div>

      {admins < 2 && (
        <Card className="bg-accent p-4 text-text sm:p-6">
          <h2 className="text-2xl font-bold">Add a second Admin</h2>
          <p className="mt-1 max-w-[70ch]">You are the only one. If you lose your phone, nobody can let you back in.</p>
        </Card>
      )}

      <InviteStaff onDone={refetch} />

      <ul className="space-y-3">
        {staff.map((account) => (
          <li key={account.id}>
            <StaffCard account={account} onDone={refetch} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function InviteStaff({ onDone }: { onDone: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const close = () => {
    setIsOpen(false);
    setForm(EMPTY);
  };
  const invite = useMutation({
    mutationFn: () => staffApi.invite({ ...form, role: form.role as StaffRole }),
    onSuccess: ({ name, isEmailSent }) => {
      if (isEmailSent) toast.success(`${name} has an email with a link to choose a password.`);
      else toast.error(`The account for ${name} is made, but the email failed. Choose “Send link again”.`);
      close();
    },
    onError: (error) => toast.error(errorMessage(error, 'The account could not be made. Please try again.')),
    onSettled: onDone,
  });
  const field = (name: 'name' | 'email' | 'phone') => ({
    id: `staff-${name}`,
    required: true,
    value: form[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [name]: event.target.value }),
  });

  if (!isOpen) {
    return (
      <Button className="min-h-11" onClick={() => setIsOpen(true)}>
        Add staff
      </Button>
    );
  }
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-2xl font-bold">Add staff</h2>
      <form
        className="mt-4 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          invite.mutate();
        }}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <Label htmlFor="staff-name">Name</Label>
            <Input {...field('name')} minLength={2} maxLength={100} autoComplete="off" />
          </div>
          <div>
            <Label htmlFor="staff-role">Role</Label>
            <Select
              id="staff-role"
              required
              placeholder="Choose one"
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value })}
              options={STAFF_ROLES}
            />
          </div>
          <div>
            <Label htmlFor="staff-email">Email</Label>
            <Input {...field('email')} type="email" autoComplete="off" />
          </div>
          <div>
            <Label htmlFor="staff-phone">Phone</Label>
            <Input {...field('phone')} type="tel" autoComplete="off" />
          </div>
        </div>
        <p className="text-sm text-gray-600">
          They choose their own password from an email link that works for 3 days, and set up an authenticator app when they first sign in.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="ghost" disabled={invite.isPending} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={invite.isPending} disabled={!form.role}>
            Add and send link
          </Button>
        </div>
      </form>
    </Card>
  );
}
