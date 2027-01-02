'use client';

import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { MAX_UPLOAD_MB, OPEN_VENDOR_STATUSES, VENDOR_DOCUMENT_KINDS, VENDOR_DOCUMENTS, type VendorDocumentKind } from '@amana/core';
import { FileList } from '@/components/files/file-list';
import { errorMessage } from '@/lib/api';
import { findFileProblem } from '@/lib/files-api';
import { openLink } from '@/lib/open-link';
import { formatDate } from '@/lib/status';
import { applicationApi, type VendorApplication, type VendorDocument } from '@/lib/vendor-application-api';

export const applicationKey = ['vendor-application'];

const fileRow = ({ id, fileName, sizeBytes, uploadedAt }: VendorDocument) => ({
  key: id,
  name: fileName || 'Document',
  size: sizeBytes,
  note: formatDate(uploadedAt),
  onOpen: () => void openLink(() => applicationApi.documentLink(id)),
});

// For staff, who only read them
export function VendorDocumentList({ documents }: { documents: VendorDocument[] }) {
  return VENDOR_DOCUMENT_KINDS.map((kind) => {
    const ofKind = documents.filter(({ label }) => label === kind);
    const { name, isRequired } = VENDOR_DOCUMENTS[kind];
    if (ofKind.length === 0 && !isRequired) return null;
    return (
      <div key={kind}>
        <h3 className="mb-1 font-sans text-base font-semibold">{name}</h3>
        {ofKind.length > 0 ? <FileList files={ofKind.map(fileRow)} /> : <p className="text-sm text-signal">Missing</p>}
      </div>
    );
  });
}

// For the applicant or vendor
export function VendorDocuments({ application }: { application: VendorApplication }) {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState<VendorDocumentKind>('OTHER');
  const refresh = () => queryClient.invalidateQueries({ queryKey: applicationKey });
  const add = useMutation({
    mutationFn: ({ kind, file }: { kind: VendorDocumentKind; file: File }) => applicationApi.addDocument(kind, file),
    onSuccess: () => toast.success('Document added.'),
    onError: (error) => toast.error(errorMessage(error, 'The document could not be added. Please try again.')),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: applicationApi.removeDocument,
    onError: (error) => toast.error(errorMessage(error, 'The document could not be removed. Please try again.')),
    onSettled: refresh,
  });
  const canRemove = OPEN_VENDOR_STATUSES.some((status) => status === application.status);

  return (
    <div className="space-y-6">
      <p className="text-sm text-gray-600">PDF, JPG or PNG, up to {MAX_UPLOAD_MB} MB each. Only Amana staff can open them.</p>
      <input
        ref={input}
        type="file"
        hidden
        aria-label={`Choose a file: ${VENDOR_DOCUMENTS[adding].name}`}
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So that the same file can be picked again after a problem
          event.target.value = '';
          if (!file) return;
          const problem = findFileProblem(file);
          if (problem) toast.error(problem);
          else add.mutate({ kind: adding, file });
        }}
      />
      {VENDOR_DOCUMENT_KINDS.map((kind) => {
        const { name, isRequired } = VENDOR_DOCUMENTS[kind];
        const ofKind = application.documents.filter(({ label }) => label === kind);
        return (
          <div key={kind}>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-sans text-base font-semibold">
                {name} <span className="font-normal text-gray-600">({isRequired ? 'required' : 'if you have it'})</span>
              </h3>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="min-h-11"
                aria-label={`Add file: ${name}`}
                loading={add.isPending && add.variables.kind === kind}
                disabled={add.isPending}
                onClick={() => {
                  setAdding(kind);
                  input.current?.click();
                }}
              >
                Add file
              </Button>
            </div>
            {ofKind.length > 0 && (
              <FileList
                disabled={remove.isPending}
                files={ofKind.map((document) => ({
                  ...fileRow(document),
                  onRemove: canRemove ? () => window.confirm(`Remove ${document.fileName}?`) && remove.mutate(document.id) : undefined,
                }))}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
