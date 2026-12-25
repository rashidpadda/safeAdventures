import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { kitStrings } from './strings';

/** Modal window: focus is trapped while it is open and returns to the opener on close. */
export function Dialog({
  isOpen,
  onOpenChange,
  title,
  description,
  isLocked = false,
  footer,
  children,
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  description: string;
  /** While a request is in flight: Escape, the close button and outside clicks do nothing. */
  isLocked?: boolean;
  footer?: ReactNode;
  children?: ReactNode;
}) {
  // Radix only returns focus to its own `Dialog.Trigger`; here the opener is remembered instead.
  const opener = useRef<HTMLElement | null>(null);
  return (
    <RadixDialog.Root
      open={isOpen}
      onOpenChange={(next) => {
        if (next || !isLocked) onOpenChange(next);
      }}
    >
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-ink/50" />
        <RadixDialog.Content
          onOpenAutoFocus={() => {
            const active = document.activeElement;
            opener.current = active instanceof HTMLElement ? active : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
          dir="ltr"
          lang="en"
          className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[calc(100dvh-2rem)] max-w-lg -translate-y-1/2 overflow-y-auto rounded-3xl bg-surface p-6 text-ink shadow-card focus:outline-none"
        >
          <div className="flex items-start justify-between gap-4">
            <RadixDialog.Title className="text-xl font-extrabold">{title}</RadixDialog.Title>
            <RadixDialog.Close
              aria-label={kitStrings.dialog.close}
              disabled={isLocked}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-stone disabled:opacity-50"
            >
              <X className="h-5 w-5" aria-hidden />
            </RadixDialog.Close>
          </div>
          <RadixDialog.Description className="mt-2 text-[15px] leading-relaxed">
            {description}
          </RadixDialog.Description>
          {children ? <div className="mt-4 space-y-4">{children}</div> : null}
          {footer ? (
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              {footer}
            </div>
          ) : null}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
