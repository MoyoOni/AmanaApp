'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { ProcurementCategory } from '@amana/core';
import { applicationKey } from '@/components/vendors/vendor-documents';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { categoryLabel } from '@/lib/status';
import { applicationApi, type VendorApplication } from '@/lib/vendor-application-api';
import { useAuthStore } from '@/store/auth';

const splitPlaces = (text: string) => [...new Set(text.split(',').map((place) => place.trim()).filter(Boolean))];

export function ApplicationForm({ application, onSaved }: { application: VendorApplication | null; onSaved: () => void }) {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const [form, setForm] = useState({
    legalName: application?.legalName ?? '',
    cacNumber: application?.cacNumber ?? '',
    tin: application?.tin ?? '',
    contactName: application?.contactName ?? user?.name ?? '',
    contactEmail: application?.contactEmail ?? user?.email ?? '',
    phone: application?.contactPhone ?? user?.phone ?? '',
    regions: application?.regions.join(', ') ?? '',
    references: application?.references ?? '',
  });
  const [categories, setCategories] = useState<string[]>(application?.categories ?? []);
  const save = useMutation({
    mutationFn: () => applicationApi.save({ ...form, categories, regions: splitPlaces(form.regions) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: applicationKey });
      toast.success('Your business details are saved.');
      onSaved();
    },
    onError: (error) => toast.error(errorMessage(error, 'Your details could not be saved. Please try again.')),
  });
  const field = (name: keyof typeof form) => ({
    id: name,
    required: true,
    value: form[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: event.target.value }),
  });

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div>
        <Label htmlFor="legalName">Registered business name</Label>
        <Input {...field('legalName')} minLength={2} maxLength={200} autoComplete="organization" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="cacNumber">CAC number</Label>
          <Input {...field('cacNumber')} maxLength={15} placeholder="RC123456" />
        </div>
        <div>
          <Label htmlFor="tin">Tax number (TIN)</Label>
          <Input {...field('tin')} maxLength={16} inputMode="numeric" />
        </div>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">What do you supply?</legend>
        <div className="grid gap-x-5 sm:grid-cols-2">
          {Object.values(ProcurementCategory).map((category) => (
            <label key={category} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                checked={categories.includes(category)}
                onChange={(event) => setCategories(event.target.checked ? [...categories, category] : categories.filter((other) => other !== category))}
              />
              {categoryLabel(category)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor="regions">Where do you deliver?</Label>
        <Input {...field('regions')} placeholder="Lagos, Ogun, Oyo" maxLength={600} />
        <p className="mt-1 text-sm text-gray-600">Put a comma between places.</p>
      </div>
      <div>
        <Label htmlFor="contactName">Contact person</Label>
        <Input {...field('contactName')} minLength={2} maxLength={100} autoComplete="name" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="contactEmail">Email</Label>
          <Input {...field('contactEmail')} type="email" maxLength={200} autoComplete="email" />
        </div>
        <div>
          <Label htmlFor="phone">Phone</Label>
          <Input {...field('phone')} type="tel" autoComplete="tel" />
          <p className="mt-1 text-sm text-gray-600">We call this number to check your application.</p>
        </div>
      </div>
      <div>
        <Label htmlFor="references">Two businesses you have supplied</Label>
        <Textarea {...field('references')} rows={3} minLength={10} maxLength={1000} />
        <p className="mt-1 text-sm text-gray-600">Give a name and phone number for each. We will call them, so please tell them first.</p>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        {application && (
          <Button type="button" variant="ghost" disabled={save.isPending} onClick={onSaved}>
            Cancel
          </Button>
        )}
        <Button type="submit" className="min-h-11" loading={save.isPending} disabled={categories.length === 0}>
          Save details
        </Button>
      </div>
    </form>
  );
}
