'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { ProcurementCategory, RequestStatus, RequestUrgency, type Bundle, type BundleAddOn } from '@amana/core';
import { FileList } from '@/components/files/file-list';
import { FilePicker } from '@/components/files/file-picker';
import { RecordFiles } from '@/components/files/record-files';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { addFiles } from '@/lib/files-api';
import { categoryLabel, formatBudget, urgencyLabel, readableCode, requestRef } from '@/lib/status';
import { useIsOffline } from '@/lib/use-is-offline';
import { isUnreachable, keepWaiting, removeWaiting, sendRequest, signedInUserId, type WaitingRequest } from '@/lib/waiting-requests';
import type { RequestDetail } from '@/types';

// The API refuses longer descriptions
const MAX_DESCRIPTION = 2000;

const budget = z.number().int('Enter a whole amount in naira').nonnegative('The budget cannot be negative').optional();

const requestSchema = z
  .object({
    category: z.nativeEnum(ProcurementCategory),
    subCategory: z.string().trim().max(100, 'Use at most 100 characters').optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(MAX_DESCRIPTION, 'Description must be at most 2,000 characters'),
    deliveryAddress: z.string().trim().min(5, 'Delivery address must be at least 5 characters').max(500, 'Use at most 500 characters'),
    deliveryCity: z.string().trim().min(2, 'City must be at least 2 characters').max(100, 'Use at most 100 characters'),
    deliveryLga: z.string().trim().min(2, 'LGA must be at least 2 characters').max(100, 'Use at most 100 characters'),
    urgency: z.nativeEnum(RequestUrgency),
    budgetMin: budget,
    budgetMax: budget,
  })
  .refine(({ budgetMin, budgetMax }) => budgetMin === undefined || budgetMax === undefined || budgetMin <= budgetMax, {
    path: ['budgetMax'],
    message: 'The maximum must be at least the minimum',
  });

type FormData = z.infer<typeof requestSchema>;

const STEPS: { title: string; fields: (keyof FormData)[] }[] = [
  { title: 'What you need', fields: ['category', 'subCategory', 'description'] },
  { title: 'Delivery location', fields: ['deliveryAddress', 'deliveryCity', 'deliveryLga'] },
  { title: 'Budget and timing', fields: ['urgency', 'budgetMin', 'budgetMax'] },
  { title: 'Files', fields: [] },
  { title: 'Review', fields: [] },
];
const REVIEW = STEPS.length - 1;
const FILES = REVIEW - 1;

const categoryOptions = Object.values(ProcurementCategory).map((value) => ({ value, label: categoryLabel(value) }));
const urgencyOptions = Object.values(RequestUrgency).map((value) => ({ value, label: urgencyLabel(value) }));

const asAmount = (value: string | number | undefined) => (value === '' || value === undefined ? undefined : Number(value));

function describeBundle(bundle: Bundle, addOns: BundleAddOn[]): string {
  const items = bundle.components.map((item) => `- ${item.quantity} ${item.unit} ${item.name}`);
  const extras = addOns.length > 0 ? [`Add-ons: ${addOns.map(readableCode).join(', ')}`] : [];
  return [bundle.name, bundle.description, ...extras, ...(items.length > 0 ? ['', 'Includes:', ...items] : [])].join('\n').slice(0, MAX_DESCRIPTION);
}

function startingValues(request?: RequestDetail, bundle?: Bundle, addOns: BundleAddOn[] = []): FormData {
  return {
    category: request?.category ?? bundle?.category ?? ProcurementCategory.OTHER,
    subCategory: request?.subCategory ?? '',
    description: request?.description ?? (bundle ? describeBundle(bundle, addOns) : ''),
    deliveryAddress: request?.deliveryAddress ?? '',
    deliveryCity: request?.deliveryCity ?? '',
    deliveryLga: request?.deliveryLga ?? '',
    urgency: request?.urgency ?? RequestUrgency.FLEXIBLE,
    budgetMin: request ? request.budgetMin ?? undefined : bundle?.priceMinNgn || undefined,
    budgetMax: request ? request.budgetMax ?? undefined : bundle?.priceMaxNgn || undefined,
  };
}

interface RequestFormProps {
  // The draft or submitted request to change. Leave out for a new one.
  request?: RequestDetail;
  bundle?: Bundle;
  addOns?: BundleAddOn[];
  // One that was filled in offline and is not sent yet
  waiting?: WaitingRequest;
}

export function RequestForm({ request, bundle, addOns, waiting }: RequestFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState<RequestDetail | null>(null);
  const [kept, setKept] = useState<WaitingRequest | null>(null);
  // Chosen for a request that is not saved yet
  const [files, setFiles] = useState<File[]>([]);
  const isOffline = useIsOffline();
  const newId = useRef<string | null>(null);
  const isSubmitted = request?.status === RequestStatus.SUBMITTED;
  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<FormData>({ resolver: zodResolver(requestSchema), defaultValues: waiting?.values ?? startingValues(request, bundle, addOns) });

  const save = async (data: FormData, isDraft: boolean, done: (saved: RequestDetail) => void) => {
    const ownerId = signedInUserId();
    if (!ownerId) return router.push('/login');
    newId.current ??= crypto.randomUUID();
    const item: WaitingRequest = {
      id: waiting?.id ?? request?.id ?? newId.current,
      ownerId,
      isNew: waiting?.isNew ?? !request,
      isDraft,
      // The usual reason for a refusal is a bundle that is no longer offered
      bundleId: waiting ? (waiting.refusedBecause ? undefined : waiting.bundleId) : bundle?.id,
      values: data,
    };
    setSaving(true);
    try {
      const saved = await sendRequest(item);
      removeWaiting(item.id);
      const failed = await addFiles('requests', saved.id, files);
      if (failed.length > 0) toast.error(`Not added: ${failed.join(', ')}. Open your request to try again.`, { duration: 15_000 });
      await queryClient.invalidateQueries();
      done(saved);
    } catch (error) {
      // Staff may start the review before a change to a submitted request arrives, so that is not kept for later
      if (isUnreachable(error) && !isSubmitted) {
        keepWaiting(item);
        setKept(item);
      } else {
        toast.error(errorMessage(error, 'Your request could not be saved. Please try again.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const submit = handleSubmit((data) =>
    save(data, false, (saved) => {
      if (isSubmitted) {
        toast.success('Your changes are saved.');
        router.push(`/requests/${saved.id}`);
      } else {
        setSubmitted(saved);
      }
    }),
  );

  const saveDraft = () =>
    save(getValues(), true, () => {
      toast.success('Draft saved. You can finish it from Requests.');
      router.push('/dashboard/requests');
    });

  if (submitted) return <Confirmation request={submitted} />;
  if (kept) return <KeptForLater isDraft={kept.isDraft} hasFiles={files.length > 0} />;

  const values = getValues();
  const sections = [
    [
      ['Category', categoryLabel(values.category)],
      ['Sub-category', values.subCategory || 'Not specified'],
      ['Description', values.description],
    ],
    [
      ['Address', values.deliveryAddress],
      ['City', values.deliveryCity],
      ['LGA', values.deliveryLga],
    ],
    [
      ['Timing', urgencyLabel(values.urgency)],
      ['Budget', formatBudget(values.budgetMin, values.budgetMax)],
    ],
    [['Added', (request?.attachments?.map(({ fileName }) => fileName) ?? files.map(({ name }) => name)).join('\n') || 'No files']],
  ];

  return (
    <Card className="max-w-3xl p-4 sm:p-6">
      {isOffline && !isSubmitted && (
        <p role="status" className="mb-6 rounded-lg bg-accent p-3 text-sm text-text">
          You’re offline – we’ll send this request as soon as you reconnect.
        </p>
      )}
      <div className="mb-6">
        <p className="text-sm text-gray-500">
          Step {step + 1} of {STEPS.length}
        </p>
        <h2 className="text-3xl font-extrabold">{STEPS[step]?.title}</h2>
        <div className="mt-2 flex gap-1" aria-hidden="true">
          {STEPS.map(({ title }, index) => (
            <span key={title} className={`h-3 flex-1 border-2 border-primary ${index <= step ? 'bg-primary' : ''}`} />
          ))}
        </div>
      </div>

      <form
        className="space-y-6"
        noValidate
        onSubmit={async (event) => {
          event.preventDefault();
          if (step === REVIEW) await submit();
          else if (await trigger(STEPS[step]?.fields)) setStep(step + 1);
        }}
      >
        {step === 0 && (
          <>
            <div>
              <Label htmlFor="category">Category *</Label>
              <Select id="category" options={categoryOptions} {...register('category')} error={errors.category?.message} />
            </div>
            <div>
              <Label htmlFor="subCategory">Sub-category</Label>
              <Input
                id="subCategory"
                {...register('subCategory')}
                placeholder="e.g. Cement or office furniture"
                error={errors.subCategory?.message}
              />
            </div>
            <div>
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                {...register('description')}
                placeholder="Describe what you need, with sizes and quantities"
                rows={6}
                error={errors.description?.message}
              />
              <p className="mt-1 text-sm text-gray-600">Vendors do not see phone numbers or emails that you write here.</p>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div>
              <Label htmlFor="deliveryAddress">Delivery address *</Label>
              <Textarea id="deliveryAddress" {...register('deliveryAddress')} rows={3} error={errors.deliveryAddress?.message} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="deliveryCity">City *</Label>
                <Input id="deliveryCity" {...register('deliveryCity')} placeholder="e.g. Lagos" error={errors.deliveryCity?.message} />
              </div>
              <div>
                <Label htmlFor="deliveryLga">LGA *</Label>
                <Input id="deliveryLga" {...register('deliveryLga')} placeholder="e.g. Ikeja" error={errors.deliveryLga?.message} />
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <Label htmlFor="urgency">How soon do you need it?</Label>
              <Select id="urgency" options={urgencyOptions} {...register('urgency')} error={errors.urgency?.message} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="budgetMin">Minimum budget (₦)</Label>
                <Input
                  id="budgetMin"
                  type="number"
                  inputMode="numeric"
                  {...register('budgetMin', { setValueAs: asAmount })}
                  error={errors.budgetMin?.message}
                />
              </div>
              <div>
                <Label htmlFor="budgetMax">Maximum budget (₦)</Label>
                <Input
                  id="budgetMax"
                  type="number"
                  inputMode="numeric"
                  {...register('budgetMax', { setValueAs: asAmount })}
                  error={errors.budgetMax?.message}
                />
              </div>
            </div>
          </>
        )}

        {step === FILES && (
          <>
            <p className="max-w-[60ch]">
              Add a BOQ, drawing, photo or WhatsApp list if you have one. You can also skip this and add files later, until we start to review
              your request. Amana may share them with the vendors we invite to quote.
            </p>
            {request ? (
              <RecordFiles owner="requests" ownerId={request.id} files={request.attachments ?? []} canAdd canRemove empty="No files yet." />
            ) : (
              <>
                {files.length > 0 && (
                  <FileList
                    files={files.map((file, index) => ({
                      key: `${index}-${file.name}`,
                      name: file.name,
                      size: file.size,
                      onRemove: () => setFiles(files.filter((other) => other !== file)),
                    }))}
                  />
                )}
                <FilePicker count={files.length} onPick={(picked) => setFiles([...files, ...picked])} />
              </>
            )}
          </>
        )}

        {step === REVIEW &&
          sections.map((rows, index) => (
            <section key={STEPS[index]?.title} className="border-b border-gray-200 pb-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-medium">{STEPS[index]?.title}</h3>
                <Button type="button" variant="ghost" size="sm" onClick={() => setStep(index)} aria-label={`Edit ${STEPS[index]?.title}`}>
                  Edit
                </Button>
              </div>
              <dl className="mt-2 space-y-2 text-sm">
                {rows.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-gray-500">{label}</dt>
                    <dd className="whitespace-pre-line break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
          {!isSubmitted && (
            <Button type="button" variant="ghost" disabled={saving} onClick={saveDraft}>
              Save as draft
            </Button>
          )}
          {step > 0 && (
            <Button type="button" variant="secondary" disabled={saving} onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          <Button
            type="submit"
            loading={saving}
            // The second tap of a double tap on Continue would submit before the review is read
            onClick={(event) => event.detail > 1 && event.preventDefault()}
          >
            {step < REVIEW ? 'Continue' : isSubmitted ? 'Save changes' : 'Submit request'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function KeptForLater({ isDraft, hasFiles }: { isDraft: boolean; hasFiles: boolean }) {
  return (
    <Card className="max-w-3xl p-6" role="status">
      <h2 className="text-3xl font-extrabold">{isDraft ? 'Draft saved on this device' : 'Request saved on this device'}</h2>
      <p className="mt-3">
        {isDraft
          ? 'You’re offline – we’ll save this draft to your account as soon as you reconnect.'
          : 'You’re offline – we’ll send this request as soon as you reconnect.'}
      </p>
      {hasFiles && <p className="mt-3 font-medium">Your files are not saved with it. Please add them to the request once it is sent.</p>}
      <p className="mt-3 text-sm text-gray-500">If you close Amana, open it again once you have a connection.</p>
      <Link
        href="/dashboard/requests"
        className="mt-6 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark"
      >
        Go to Requests
      </Link>
    </Card>
  );
}

function Confirmation({ request }: { request: RequestDetail }) {
  return (
    <Card className="max-w-3xl p-6" role="status">
      <h2 className="text-3xl font-extrabold">Request submitted</h2>
      <p className="mt-3">
        We’ve received your request. Our team will review and share curated quotes within <strong>24 business hours</strong>.
      </p>
      <p className="mt-4 text-sm text-gray-500">Your request ID</p>
      <p className="text-lg font-semibold">{requestRef(request)}</p>
      <Link
        href={`/requests/${request.id}`}
        className="mt-6 inline-flex items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark"
      >
        View your request
      </Link>
    </Card>
  );
}
