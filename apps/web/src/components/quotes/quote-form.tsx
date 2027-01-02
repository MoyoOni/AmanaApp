'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { quotesApi, type QuoteDetail } from '@/lib/quotes-api';
import type { RequestItem, VendorInvitation } from '@/lib/sourcing-api';
import { categoryLabel, formatNgn, requestRef } from '@/lib/status';

const DAY = 86_400_000;
const dateFromNow = (days: number) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10);
const toInputDate = (date?: string | null) => date?.slice(0, 10) ?? '';
const toApiDate = (date: string) => new Date(date).toISOString();

const quoteSchema = z
  .object({
    validUntil: z.string().min(1, 'Choose a date'),
    deliveryWindowStart: z.string(),
    deliveryWindowEnd: z.string(),
    paymentTerms: z.string(),
    buyerNotes: z.string(),
    lineItems: z
      .array(
        z.object({
          description: z.string().trim().min(1, 'Description is required'),
          quantity: z.number({ invalid_type_error: 'Enter a number' }).positive('Must be more than 0'),
          unit: z.string().trim().min(1, 'Unit is required'),
          unitPrice: z
            .number({ invalid_type_error: 'Enter a price' })
            .int('Use whole naira')
            .nonnegative('Cannot be negative'),
          notes: z.string(),
        }),
      )
      .min(1),
  })
  .refine((quote) => !quote.deliveryWindowStart || !quote.deliveryWindowEnd || quote.deliveryWindowStart <= quote.deliveryWindowEnd, {
    message: 'Delivery cannot end before it starts',
    path: ['deliveryWindowEnd'],
  });

type FormData = z.infer<typeof quoteSchema>;

// Rounded per line, as the API does it
const totalOf = (items: FormData['lineItems']) =>
  items.reduce((sum, item) => sum + Math.round((item.quantity || 0) * (item.unitPrice || 0)), 0);

const emptyItem = { description: '', quantity: 1, unit: '', unitPrice: 0, notes: '' };

// A new quote starts from the list staff made, so the vendor only adds prices
function startingItems(quote: QuoteDetail | undefined, items: RequestItem[]): FormData['lineItems'] {
  if (quote) {
    return quote.lineItems.map(({ description, quantity, unit, unitPrice, notes }) => ({
      description, quantity, unit, unitPrice, notes: notes ?? '',
    }));
  }
  if (items.length === 0) return [emptyItem];
  return items.map(({ description, quantity, unit, specification }) => ({
    description, quantity, unit, unitPrice: 0, notes: specification ?? '',
  }));
}

function initialValues(quote?: QuoteDetail, items: RequestItem[] = []): FormData {
  return {
    validUntil: quote ? toInputDate(quote.validUntil) : dateFromNow(7),
    deliveryWindowStart: quote ? toInputDate(quote.deliveryWindowStart) : dateFromNow(14),
    deliveryWindowEnd: quote ? toInputDate(quote.deliveryWindowEnd) : dateFromNow(21),
    paymentTerms: quote?.paymentTerms ?? '',
    buyerNotes: quote?.buyerNotes ?? '',
    lineItems: startingItems(quote, items),
  };
}

type QuotedRequest = Pick<VendorInvitation['request'], 'id' | 'number' | 'category' | 'description' | 'deliveryCity' | 'deliveryLga'> &
  Partial<Pick<VendorInvitation['request'], 'items'>>;

// Creates a quote for the request, or edits the draft it is given
export function QuoteForm({ request, quote }: { request: QuotedRequest; quote?: QuoteDetail }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const { register, control, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(quoteSchema),
    defaultValues: initialValues(quote, request.items),
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'lineItems' });
  const total = totalOf(useWatch({ control, name: 'lineItems' }));

  const save = async ({ validUntil, deliveryWindowStart, deliveryWindowEnd, ...rest }: FormData, send: boolean) => {
    if (totalOf(rest.lineItems) <= 0) {
      toast.error('The quote total must be more than ₦0.');
      return;
    }
    if (send && !window.confirm(`Send this quote for ${formatNgn(totalOf(rest.lineItems))} to Amana?`)) return;

    setIsSaving(true);
    try {
      const terms = {
        ...rest,
        validUntil: toApiDate(validUntil),
        deliveryWindowStart: deliveryWindowStart ? toApiDate(deliveryWindowStart) : null,
        deliveryWindowEnd: deliveryWindowEnd ? toApiDate(deliveryWindowEnd) : null,
      };
      let id = quote?.id;
      if (id) {
        await quotesApi.update(id, terms);
        if (send) await quotesApi.send(id);
      } else {
        id = (await quotesApi.create({ ...terms, requestId: request.id, isDraft: !send })).id;
      }
      toast.success(send ? 'Quote sent to Amana.' : 'Draft saved.');
      await queryClient.invalidateQueries({ queryKey: ['vendor-quotes'] });
      router.push(`/vendor/quotes/${id}`);
    } catch (error: unknown) {
      toast.error(errorMessage(error, 'The quote could not be saved. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="p-4 sm:p-6 mt-6">
      <form onSubmit={handleSubmit((data) => save(data, true))} className="space-y-6">
        <div className="rounded-lg bg-gray-50 p-4 text-sm">
          <p className="font-medium">
            {requestRef(request)} · {categoryLabel(request.category)}
          </p>
          <p className="mt-1 whitespace-pre-line break-words">{request.description}</p>
          <p className="mt-1 text-gray-600">{[request.deliveryLga, request.deliveryCity].filter(Boolean).join(', ')}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="validUntil">Valid until *</Label>
            <Input id="validUntil" type="date" {...register('validUntil')} error={errors.validUntil?.message} />
          </div>
          <div>
            <Label htmlFor="deliveryWindowStart">Delivery from</Label>
            <Input id="deliveryWindowStart" type="date" {...register('deliveryWindowStart')} />
          </div>
          <div>
            <Label htmlFor="deliveryWindowEnd">Delivery to</Label>
            <Input
              id="deliveryWindowEnd"
              type="date"
              {...register('deliveryWindowEnd')}
              error={errors.deliveryWindowEnd?.message}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="paymentTerms">Payment terms</Label>
          <Input id="paymentTerms" {...register('paymentTerms')} />
        </div>

        <div>
          <Label htmlFor="buyerNotes">Notes for the buyer</Label>
          <Textarea id="buyerNotes" {...register('buyerNotes')} rows={3} />
          <p className="mt-1 text-sm text-gray-600">Buyers do not see phone numbers or emails.</p>
        </div>

        <fieldset className="border-t border-gray-200 pt-6 space-y-4">
          <legend className="sr-only">Items</legend>
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">Items</h2>
            <Button type="button" onClick={() => append(emptyItem)} variant="secondary">
              + Add item
            </Button>
          </div>

          {fields.map((field, index) => {
            const itemErrors = errors.lineItems?.[index];
            const id = (name: string) => `item-${index}-${name}`;
            return (
              <div key={field.id} className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 border border-gray-200 rounded-lg">
                <div className="col-span-2 md:col-span-4">
                  <Label htmlFor={id('description')}>Description *</Label>
                  <Input
                    id={id('description')}
                    {...register(`lineItems.${index}.description`)}
                    error={itemErrors?.description?.message}
                  />
                </div>
                <div>
                  <Label htmlFor={id('quantity')}>Quantity *</Label>
                  <Input
                    id={id('quantity')}
                    type="number"
                    step="any"
                    {...register(`lineItems.${index}.quantity`, { valueAsNumber: true })}
                    error={itemErrors?.quantity?.message}
                  />
                </div>
                <div>
                  <Label htmlFor={id('unit')}>Unit *</Label>
                  <Input
                    id={id('unit')}
                    {...register(`lineItems.${index}.unit`)}
                    error={itemErrors?.unit?.message}
                    placeholder="bag, kg, m"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor={id('unitPrice')}>Unit price (₦) *</Label>
                  <Input
                    id={id('unitPrice')}
                    type="number"
                    {...register(`lineItems.${index}.unitPrice`, { valueAsNumber: true })}
                    error={itemErrors?.unitPrice?.message}
                  />
                </div>
                <div className="col-span-2 md:col-span-4">
                  <Label htmlFor={id('notes')}>Notes</Label>
                  <Input id={id('notes')} {...register(`lineItems.${index}.notes`)} />
                </div>
                {fields.length > 1 && (
                  <div className="col-span-2 md:col-span-4 flex justify-end">
                    <Button type="button" variant="ghost" className="text-signal" onClick={() => remove(index)}>
                      Remove item {index + 1}
                    </Button>
                  </div>
                )}
              </div>
            );
          })}

          <p className="flex justify-between text-lg font-semibold">
            <span>Total</span>
            <span>{formatNgn(total)}</span>
          </p>
        </fieldset>

        <div className="flex flex-wrap justify-end gap-3">
          <Button type="button" variant="ghost" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="button" variant="secondary" disabled={isSaving} onClick={handleSubmit((data) => save(data, false))}>
            Save draft
          </Button>
          <Button type="submit" disabled={isSaving}>
            Send quote
          </Button>
        </div>
      </form>
    </Card>
  );
}
