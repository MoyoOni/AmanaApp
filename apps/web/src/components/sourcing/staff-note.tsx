import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@amana/ui';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/api';
import { useIsAdmin } from '@/store/auth';

interface StaffNoteProps {
  id: string;
  text: string | null;
  onSave: (text: string) => Promise<unknown>;
}

export function StaffNote({ id, text, onSave }: StaffNoteProps) {
  const isAdmin = useIsAdmin();
  const [notes, setNotes] = useState(text ?? '');
  const [saved, setSaved] = useState(notes);
  const save = useMutation({
    mutationFn: () => onSave(notes),
    onSuccess: () => {
      setSaved(notes);
      toast.success('Note saved.');
    },
    onError: (error) => toast.error(errorMessage(error, 'The note could not be saved. Please try again.')),
  });

  return (
    <div>
      <Label htmlFor={id}>Staff note (buyers and vendors never see this)</Label>
      <Textarea id={id} readOnly={!isAdmin} rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      {notes !== saved && (
        <Button variant="secondary" size="sm" className="mt-2 min-h-11" disabled={save.isPending} onClick={() => save.mutate()}>
          Save note
        </Button>
      )}
    </div>
  );
}
