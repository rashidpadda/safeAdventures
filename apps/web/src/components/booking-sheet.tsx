'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { createContext, useContext } from 'react';

const BookingSheetContext = createContext<{ close: () => void } | null>(null);

/** Lets content inside the sheet close it ("Keep browsing"); null when not inside a sheet. */
export function useBookingSheet() {
  return useContext(BookingSheetContext);
}

/**
 * Bottom sheet shell for booking on phones: drag handle, title, close button and a content area
 * that fills the rest (the content scrolls and pins its own footer). Uses `dvh` so the browser
 * toolbar does not push the footer off screen. Open and closed state is controlled by the owner.
 */
export function BookingSheet({
  open,
  onOpenChange,
  title,
  closeLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  closeLabel: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 motion-safe:animate-[fade-in_0.2s_ease-out]" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 flex h-[92dvh] max-h-[92dvh] flex-col overflow-hidden rounded-t-[28px] bg-surface shadow-card focus:outline-none lg:hidden"
        >
          <span
            aria-hidden
            className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line-strong"
          />
          <div className="flex shrink-0 items-center justify-between px-5 pb-1 pt-2">
            <Dialog.Title className="text-xl font-extrabold text-ink">{title}</Dialog.Title>
            <Dialog.Close
              aria-label={closeLabel}
              className="grid h-11 w-11 place-items-center rounded-xl bg-stone text-ink"
            >
              <X className="h-5 w-5" aria-hidden />
            </Dialog.Close>
          </div>
          <BookingSheetContext.Provider value={{ close: () => onOpenChange(false) }}>
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
          </BookingSheetContext.Provider>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
