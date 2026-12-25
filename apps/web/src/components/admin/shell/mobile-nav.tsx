'use client';

import * as Dialog from '@radix-ui/react-dialog';
import type { Me } from '@safeadventures/shared';
import { Menu, X } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { Sidebar } from './sidebar';
import { shellStrings } from './strings';

const ICON_BUTTON =
  'grid h-11 w-11 shrink-0 place-items-center rounded-xl focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-amber';

/** The top bar's way into the drawer. */
export const menuButton = (
  <button type="button" aria-label={shellStrings.openMenu} className={`${ICON_BUTTON} lg:hidden`}>
    <Menu className="h-5 w-5" aria-hidden />
  </button>
);

/**
 * Below the `lg` width the sidebar lives in a drawer. `trigger` is the button that opens it, and
 * gets the focus back when it closes.
 */
export function MobileNav({ staff, trigger }: { staff: Me; trigger: ReactElement }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <Dialog.Root open={isOpen} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/50" />
        <Dialog.Content
          dir="ltr"
          lang="en"
          aria-describedby={undefined}
          className="fixed inset-y-0 start-0 z-50 w-[min(300px,85vw)] overflow-y-auto bg-ink focus:outline-none"
        >
          <Dialog.Title className="sr-only">{shellStrings.menuTitle}</Dialog.Title>
          <Sidebar staff={staff} onNavigate={() => setOpen(false)} />
          <Dialog.Close
            aria-label={shellStrings.closeMenu}
            className={`${ICON_BUTTON} absolute end-2 top-4 text-white`}
          >
            <X className="h-5 w-5" aria-hidden />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
