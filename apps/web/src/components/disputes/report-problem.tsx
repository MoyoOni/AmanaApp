'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { FileList } from '@/components/files/file-list';
import { FilePicker } from '@/components/files/file-picker';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { disputesApi, PROBLEMS } from '@/lib/disputes-api';
import { addFiles } from '@/lib/files-api';

export function ReportProblem({ orderId, viewer }: { orderId: string; viewer: 'buyer' | 'vendor' }) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const report = useMutation({
    mutationFn: async () => {
      const { id } = await disputesApi.create({ orderId, type, description });
      return addFiles('disputes', id, files);
    },
    onSuccess: (failed) => {
      toast.success('We have your report and will look into it.');
      if (failed.length > 0) toast.error(`Not added: ${failed.join(', ')}. Please add them again on this page.`);
    },
    onError: (error) => toast.error(errorMessage(error, 'Your report could not be sent. Please try again.')),
    onSettled: () => queryClient.invalidateQueries(),
  });

  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-2xl font-bold">Something wrong?</h2>
      <p className="mt-2 max-w-[70ch] text-gray-600">
        {viewer === 'buyer'
          ? 'Tell us if something is missing, damaged or late. We hold your money until it is settled.'
          : 'Tell us if something stops you from finishing this order. The order waits until it is settled.'}
      </p>
      {!isOpen ? (
        <Button variant="secondary" className="mt-4 min-h-11" onClick={() => setIsOpen(true)}>
          Report a problem
        </Button>
      ) : (
        <form
          className="mt-5 space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            report.mutate();
          }}
        >
          <div>
            <Label htmlFor="problem-type">What is wrong?</Label>
            <Select
              id="problem-type"
              required
              placeholder="Choose one"
              value={type}
              onChange={(event) => setType(event.target.value)}
              options={Object.entries(PROBLEMS).map(([value, label]) => ({ value, label }))}
            />
          </div>
          <div>
            <Label htmlFor="problem-description">What happened?</Label>
            <Textarea
              id="problem-description"
              required
              minLength={10}
              maxLength={2000}
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
            <p className="mt-1 text-sm text-gray-600">
              Say which items and how many. Amana and the {viewer === 'buyer' ? 'vendor' : 'buyer'} can read this.
            </p>
          </div>
          <div className="space-y-3">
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
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="ghost" disabled={report.isPending} onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={report.isPending} disabled={!type || description.trim().length < 10}>
              Send report
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
