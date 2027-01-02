'use client';

import { Suspense, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/layout/header';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/lib/api';
import { bundlesApi } from '@/lib/bundles-api';
import { requestsApi, type CreateRequestPayload } from '@/lib/queries';
import { ProcurementCategory, RequestUrgency, type Bundle } from '@amana/core';

// The API refuses longer descriptions
const MAX_DESCRIPTION = 2000;

const requestSchema = z.object({
  category: z.nativeEnum(ProcurementCategory),
  subCategory: z.string().optional(),
  description: z.string().min(10, 'Description must be at least 10 characters').max(MAX_DESCRIPTION, 'Description must be at most 2,000 characters'),
  deliveryCity: z.string().min(2, 'Delivery city must be at least 2 characters'),
  deliveryLga: z.string().min(2, 'Delivery LGA must be at least 2 characters'),
  deliveryAddress: z.string().min(5, 'Delivery address must be at least 5 characters'),
  urgency: z.nativeEnum(RequestUrgency).optional(),
  budgetMin: z.number().nonnegative('Minimum budget must be non-negative').optional(),
  budgetMax: z.number().nonnegative('Maximum budget must be non-negative').optional(),
});

// Define options for selects
const categoryOptions = [
  { value: ProcurementCategory.CONSTRUCTION, label: 'Construction' },
  { value: ProcurementCategory.AV_SOUND, label: 'AV & Sound' },
  { value: ProcurementCategory.SOLAR_POWER, label: 'Solar & Power' },
  { value: ProcurementCategory.RETAIL_FITOUT, label: 'Retail Fit-out' },
  { value: ProcurementCategory.FMCG_WHOLESALE, label: 'FMCG Wholesale' },
  { value: ProcurementCategory.SME_EQUIPMENT, label: 'SME Equipment' },
  { value: ProcurementCategory.OTHER, label: 'Other' },
];

const urgencyOptions = [
  { value: RequestUrgency.FLEXIBLE, label: 'Flexible timeline' },
  { value: RequestUrgency.SOON, label: 'Needed soon' },
  { value: RequestUrgency.URGENT, label: 'Urgent' },
];

type FormData = z.infer<typeof requestSchema>;

function describeBundle(bundle: Bundle): string {
  const items = bundle.components.map((item) => `- ${item.quantity} ${item.unit} ${item.name}`);
  return [bundle.name, bundle.description, ...(items.length > 0 ? ['', 'Includes:', ...items] : [])].join('\n').slice(0, MAX_DESCRIPTION);
}

export default function CreateRequestPage() {
  // next build requires a Suspense boundary around useSearchParams
  return (
    <Suspense>
      <CreateRequestForm />
    </Suspense>
  );
}

function CreateRequestForm() {
  const router = useRouter();
  const bundleId = useSearchParams().get('bundleId');
  const [loading, setLoading] = useState(false);
  
  const form = useForm<FormData>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      category: ProcurementCategory.OTHER,
      subCategory: '',
      description: '',
      deliveryCity: '',
      deliveryLga: '',
      deliveryAddress: '',
      urgency: RequestUrgency.FLEXIBLE,
      budgetMin: undefined,
      budgetMax: undefined,
    },
  });

  const { register, handleSubmit, formState: { errors }, setValue } = form;

  const { data: bundle, isError: isBundleMissing } = useQuery({
    queryKey: ['bundle', bundleId],
    queryFn: async () => {
      const found = await bundlesApi.getBundle(bundleId ?? '');
      if (!found.isActive) throw new Error('This bundle is no longer offered');
      return found;
    },
    retry: 1,
    enabled: Boolean(bundleId),
    // Fetching again would overwrite what the buyer has typed
    staleTime: Infinity,
  });

  useEffect(() => {
    if (!bundle) return;
    setValue('category', bundle.category);
    setValue('description', describeBundle(bundle));
    setValue('budgetMin', bundle.priceMinNgn ?? undefined);
    setValue('budgetMax', bundle.priceMaxNgn ?? undefined);
  }, [bundle, setValue]);

  const onSubmit = async (data: FormData) => {
    try {
      setLoading(true);
      
      // Prepare payload
      const payload: CreateRequestPayload = {
        category: data.category,
        subCategory: data.subCategory || undefined,
        description: data.description,
        deliveryCity: data.deliveryCity,
        deliveryLga: data.deliveryLga,
        deliveryAddress: data.deliveryAddress,
        urgency: data.urgency,
        budgetMin: data.budgetMin,
        budgetMax: data.budgetMax,
        bundleId: bundle?.id,
      };
      
      // Make API call
      await requestsApi.create(payload);
      
      toast.success('Request submitted successfully!');
      router.push('/dashboard');
      router.refresh();
    } catch (error: unknown) {
      console.error('Failed to create request:', error);
      toast.error(errorMessage(error, 'Failed to create request'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Header 
        title="Create New Request" 
        action={{ label: 'Back to Dashboard', href: '/dashboard' }} 
      />

      <Card className="p-6 mt-6">
        {bundle && (
          <p className="mb-6 rounded-lg bg-gray-50 p-3 text-sm">
            Based on the <strong>{bundle.name}</strong> bundle. Change anything you need.
          </p>
        )}
        {isBundleMissing && (
          <p className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            We could not load this bundle. You can still describe what you need below.
          </p>
        )}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div>
            <Label htmlFor="category">Category *</Label>
            <Select 
              id="category" 
              options={categoryOptions}
              {...register('category')}
            />
            {errors.category && (
              <p className="text-red-500 text-sm mt-1">{errors.category.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="subCategory">Sub Category</Label>
            <Input
              id="subCategory"
              {...register('subCategory')}
              placeholder="e.g., Office furniture, IT equipment, etc."
            />
            {errors.subCategory && (
              <p className="text-red-500 text-sm mt-1">{errors.subCategory.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="description">Description *</Label>
            <Textarea
              id="description"
              {...register('description')}
              placeholder="Describe what you need in detail..."
              rows={5}
            />
            {errors.description && (
              <p className="text-red-500 text-sm mt-1">{errors.description.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="deliveryAddress">Delivery Address *</Label>
            <Textarea
              id="deliveryAddress"
              {...register('deliveryAddress')}
              placeholder="Full delivery address"
              rows={3}
            />
            {errors.deliveryAddress && (
              <p className="text-red-500 text-sm mt-1">{errors.deliveryAddress.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="deliveryCity">City *</Label>
              <Input
                id="deliveryCity"
                {...register('deliveryCity')}
                placeholder="e.g., Lagos, Abuja, Port Harcourt"
              />
              {errors.deliveryCity && (
                <p className="text-red-500 text-sm mt-1">{errors.deliveryCity.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="deliveryLga">LGA *</Label>
              <Input
                id="deliveryLga"
                {...register('deliveryLga')}
                placeholder="e.g., Ikeja, Garki, Obalende"
              />
              {errors.deliveryLga && (
                <p className="text-red-500 text-sm mt-1">{errors.deliveryLga.message}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="urgency">Urgency</Label>
              <Select 
                id="urgency" 
                options={urgencyOptions}
                {...register('urgency')}
              />
              {errors.urgency && (
                <p className="text-red-500 text-sm mt-1">{errors.urgency.message}</p>
              )}
            </div>

            <div>
              <Label htmlFor="budgetMin">Min Budget (₦)</Label>
              <Input
                id="budgetMin"
                type="number"
                step="1"
                {...register('budgetMin', { valueAsNumber: true })}
                placeholder="0"
                onChange={(e) => {
                  const value = e.target.value;
                  form.setValue('budgetMin', value ? parseFloat(value) : undefined);
                }}
              />
              {errors.budgetMin && (
                <p className="text-red-500 text-sm mt-1">{errors.budgetMin.message}</p>
              )}
            </div>
          </div>

          <div>
            <Label htmlFor="budgetMax">Max Budget (₦)</Label>
            <Input
              id="budgetMax"
              type="number"
              step="1"
              {...register('budgetMax', { valueAsNumber: true })}
              placeholder="Maximum amount you're willing to spend"
              onChange={(e) => {
                const value = e.target.value;
                form.setValue('budgetMax', value ? parseFloat(value) : undefined);
              }}
            />
            {errors.budgetMax && (
              <p className="text-red-500 text-sm mt-1">{errors.budgetMax.message}</p>
            )}
          </div>

          <div className="pt-4">
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? 'Submitting Request...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}