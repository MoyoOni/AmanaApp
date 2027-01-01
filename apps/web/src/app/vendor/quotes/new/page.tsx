'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { isAxiosError } from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { quotesApi, type CreateQuotePayload } from '@/lib/quotes-api';

const quoteSchema = z.object({
  requestId: z.string().min(1, 'Request ID is required'),
  totalAmount: z.number().positive('Total amount must be positive'),
  validUntil: z.string().datetime({ message: 'Valid until date is required' }),
  deliveryWindowStart: z.string().datetime({ message: 'Delivery start date is required' }).optional(),
  deliveryWindowEnd: z.string().datetime({ message: 'Delivery end date is required' }).optional(),
  paymentTerms: z.string().optional(),
  lineItems: z.array(
    z.object({
      description: z.string().min(1, 'Description is required'),
      quantity: z.number().positive('Quantity must be positive'),
      unit: z.string().min(1, 'Unit is required'),
      unitPrice: z.number().nonnegative('Unit price cannot be negative'),
      notes: z.string().optional(),
    })
  ).min(1, 'At least one line item is required'),
  buyerNotes: z.string().optional(),
});

type FormData = z.infer<typeof quoteSchema>;

interface LineItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  notes: string;
}

export default function CreateQuotePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { description: '', quantity: 1, unit: '', unitPrice: 0, notes: '' }
  ]);
  
  const form = useForm<FormData>({
    resolver: zodResolver(quoteSchema),
    defaultValues: {
      requestId: '',
      totalAmount: 0,
      validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16), // 7 days from now
      deliveryWindowStart: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16), // 14 days from now
      deliveryWindowEnd: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16), // 21 days from now
      paymentTerms: '',
      lineItems: [],
      buyerNotes: '',
    },
  });

  const { register, handleSubmit, formState: { errors }, setValue } = form;

  // Handle line item changes
  const updateLineItem = (index: number, field: keyof LineItem, value: string | number) => {
    setLineItems(prevItems => {
      const updated = [...prevItems];
      const currentItem = updated[index];
      
      // Ensure the item exists
      if (!currentItem) return prevItems;
      
      // Create new item with updated field
      let updatedItem: LineItem;
      switch(field) {
        case 'description':
          updatedItem = {
            description: value as string,
            quantity: currentItem.quantity,
            unit: currentItem.unit,
            unitPrice: currentItem.unitPrice,
            notes: currentItem.notes
          };
          break;
        case 'quantity':
          updatedItem = {
            description: currentItem.description,
            quantity: value as number,
            unit: currentItem.unit,
            unitPrice: currentItem.unitPrice,
            notes: currentItem.notes
          };
          break;
        case 'unit':
          updatedItem = {
            description: currentItem.description,
            quantity: currentItem.quantity,
            unit: value as string,
            unitPrice: currentItem.unitPrice,
            notes: currentItem.notes
          };
          break;
        case 'unitPrice':
          updatedItem = {
            description: currentItem.description,
            quantity: currentItem.quantity,
            unit: currentItem.unit,
            unitPrice: value as number,
            notes: currentItem.notes
          };
          break;
        case 'notes':
          updatedItem = {
            description: currentItem.description,
            quantity: currentItem.quantity,
            unit: currentItem.unit,
            unitPrice: currentItem.unitPrice,
            notes: value as string
          };
          break;
        default:
          updatedItem = currentItem;
      }
      
      updated[index] = updatedItem;
      
      // Update form value
      setValue('lineItems', updated);
      
      // Calculate total amount when unit prices or quantities change
      if (field === 'unitPrice' || field === 'quantity') {
        const total = updated.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
        setValue('totalAmount', total);
      }
      
      return updated;
    });
  };

  const addLineItem = () => {
    const newItem: LineItem = { description: '', quantity: 1, unit: '', unitPrice: 0, notes: '' };
    const updated = [...lineItems, newItem];
    setLineItems(updated);
    setValue('lineItems', updated);
  };

  const removeLineItem = (index: number) => {
    const updated = lineItems.filter((_, i) => i !== index);
    setLineItems(updated);
    setValue('lineItems', updated);
    
    // Recalculate total amount
    const total = updated.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
    setValue('totalAmount', total);
  };

  const onSubmit = async (data: FormData) => {
    try {
      setLoading(true);
      
      // Prepare payload with processed line items
      const payload: CreateQuotePayload = {
        ...data,
        lineItems: lineItems.map(item => ({
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
          notes: item.notes,
        })),
      };
      
      // Make API call
      await quotesApi.create(payload);
      
      toast.success('Quote created successfully!');
      router.push('/vendor/quotes');
      router.refresh();
    } catch (error: unknown) {
      console.error('Failed to create quote:', error);
      const message = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
      toast.error(message || 'Failed to create quote');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Header 
        title="Create New Quote" 
        action={{ label: 'Back to Quotes', href: '/vendor/quotes' }} 
      />

      <Card className="p-6 mt-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="requestId">Request ID *</Label>
              <Input
                id="requestId"
                {...register('requestId')}
                placeholder="Enter request ID"
              />
              {errors.requestId && (
                <p className="text-red-500 text-sm mt-1">{errors.requestId.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="totalAmount">Total Amount (₦)*</Label>
              <Input
                id="totalAmount"
                type="number"
                {...register('totalAmount', { valueAsNumber: true })}
                placeholder="0"
                readOnly
              />
              {errors.totalAmount && (
                <p className="text-red-500 text-sm mt-1">{errors.totalAmount.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="validUntil">Valid Until *</Label>
              <Input
                id="validUntil"
                type="datetime-local"
                {...register('validUntil')}
              />
              {errors.validUntil && (
                <p className="text-red-500 text-sm mt-1">{errors.validUntil.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="deliveryWindowStart">Delivery Start</Label>
              <Input
                id="deliveryWindowStart"
                type="datetime-local"
                {...register('deliveryWindowStart')}
              />
              {errors.deliveryWindowStart && (
                <p className="text-red-500 text-sm mt-1">{errors.deliveryWindowStart.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="deliveryWindowEnd">Delivery End</Label>
              <Input
                id="deliveryWindowEnd"
                type="datetime-local"
                {...register('deliveryWindowEnd')}
              />
              {errors.deliveryWindowEnd && (
                <p className="text-red-500 text-sm mt-1">{errors.deliveryWindowEnd.message}</p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="paymentTerms">Payment Terms</Label>
            <Input
              id="paymentTerms"
              {...register('paymentTerms')}
              placeholder="e.g., Net 30, Cash on Delivery, etc."
            />
            {errors.paymentTerms && (
              <p className="text-red-500 text-sm mt-1">{errors.paymentTerms.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="buyerNotes">Notes for Buyer</Label>
            <Textarea
              id="buyerNotes"
              {...register('buyerNotes')}
              placeholder="Any special notes or conditions for the buyer..."
              rows={3}
            />
            {errors.buyerNotes && (
              <p className="text-red-500 text-sm mt-1">{errors.buyerNotes.message}</p>
            )}
          </div>

          <div className="border-t pt-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-medium">Line Items</h3>
              <Button type="button" onClick={addLineItem} variant="secondary">
                + Add Item
              </Button>
            </div>

            {lineItems.map((item, index) => (
              <div key={index} className="grid grid-cols-12 gap-2 mb-4 p-4 border rounded-lg">
                <div className="col-span-4">
                  <Label>Description *</Label>
                  <Input
                    value={item.description}
                    onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                    placeholder="Item description"
                  />
                </div>
                
                <div className="col-span-2">
                  <Label>Qty *</Label>
                  <Input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => updateLineItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                    placeholder="0"
                  />
                </div>
                
                <div className="col-span-2">
                  <Label>Unit *</Label>
                  <Input
                    value={item.unit}
                    onChange={(e) => updateLineItem(index, 'unit', e.target.value)}
                    placeholder="e.g., pcs, kg, m"
                  />
                </div>
                
                <div className="col-span-2">
                  <Label>Unit Price *</Label>
                  <Input
                    type="number"
                    value={item.unitPrice}
                    onChange={(e) => updateLineItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                    placeholder="0"
                  />
                </div>
                
                <div className="col-span-1 flex items-end">
                  <Button 
                    type="button" 
                    onClick={() => removeLineItem(index)}
                    variant="ghost"
                    className="text-red-600"
                  >
                    ×
                  </Button>
                </div>
                
                <div className="col-span-12 mt-2">
                  <Label>Notes</Label>
                  <Input
                    value={item.notes}
                    onChange={(e) => updateLineItem(index, 'notes', e.target.value)}
                    placeholder="Additional notes"
                  />
                </div>
              </div>
            ))}

            {errors.lineItems && (
              <p className="text-red-500 text-sm mt-1">{errors.lineItems.message}</p>
            )}
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => router.back()}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Creating Quote...' : 'Create Quote'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}