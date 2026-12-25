'use client';

import { useState, type FormEvent } from 'react';
import { ActionError } from '@/components/admin/ui/action-error';
import { Dialog } from '@/components/admin/ui/dialog';
import { useClientAction } from '@/components/admin/ui/use-client-action';
import { useRefusedFocus } from '@/components/admin/ui/use-refused-focus';
import { Button } from '@/components/ui/button';
import { useRouter } from '@/i18n/routing';
import { toursClient } from '../tours-client';
import { BasicsFields } from './basics-fields';
import { BLANK_TOUR, requestOf, slugFrom, type NewTourBox } from './new-tour-form';
import { newTourStrings as words } from './strings';
import { VisitFields } from './visit-fields';

const FORM_ID = 'new-tour';

export function NewTourDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState(BLANK_TOUR);
  const [errors, setErrors] = useState<Partial<Record<NewTourBox, string>>>({});
  const { isBusy, error, run, reset } = useClientAction();
  const { container, refuse } = useRefusedFocus<HTMLFormElement>();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { request, wrong = [] } = requestOf(form);
    setErrors(Object.fromEntries(wrong.map((box) => [box, words.errors[box]])));
    if (!request) return refuse();
    const result = await run(async () => (await toursClient()).create(request));
    if (result?.ok) {
      // Beside the list this dialog's owner stays on screen through the navigation.
      onClose();
      router.push(`/admin/products/${result.data.id}`);
    } else if (result?.error === 'refused' && result.reason === 'slug_taken') {
      setErrors({ slug: words.slugTaken });
      refuse();
    }
  }

  function change(patch: Partial<typeof form>) {
    setForm((current) => {
      const next = { ...current, ...patch };
      // The address follows the name until someone writes their own.
      const follows = current.slug === slugFrom(current.title);
      return patch.title !== undefined && follows ? { ...next, slug: slugFrom(next.title) } : next;
    });
    setErrors({});
    reset();
  }

  // Esc, the cross and a click outside ask first; the Cancel button says what it does.
  function dismiss() {
    const isTyped = JSON.stringify(form) !== JSON.stringify(BLANK_TOUR);
    if (!isTyped || window.confirm(words.discard)) onClose();
  }

  const fields = { form, errors, onChange: change };
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => !isOpen && dismiss()}
      title={words.title}
      description={words.body}
      isLocked={isBusy}
      footer={
        <>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {words.cancel}
          </Button>
          <Button type="submit" form={FORM_ID} variant="dark" disabled={isBusy}>
            {words.create}
          </Button>
        </>
      }
    >
      <form
        ref={container}
        id={FORM_ID}
        noValidate
        className="space-y-4"
        onSubmit={(event) => void submit(event)}
      >
        <BasicsFields {...fields} />
        <VisitFields {...fields} />
      </form>
      {error && error !== 'refused' ? (
        <p role="alert" className="text-sm font-medium text-danger">
          <ActionError error={error} />
        </p>
      ) : null}
    </Dialog>
  );
}
