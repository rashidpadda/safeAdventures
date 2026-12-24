'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Card } from '@/components/admin/ui/card';
import { Dialog } from '@/components/admin/ui/dialog';
import { useLeaveWarning } from '@/components/admin/ui/use-leave-warning';
import { useMediaQuery } from '@/components/admin/ui/use-media-query';
import { Button } from '@/components/ui/button';
import { promoStrings as words } from './strings';

export const DESKTOP = '(min-width: 1280px)';

interface FrameProps {
  title: string;
  isBusy: boolean;
  isTyped: boolean;
  formId: string;
  onClose: () => void;
  children: ReactNode;
}

function Buttons({ isBusy, formId, onClose }: FrameProps) {
  return (
    <>
      <Button variant="outline" disabled={isBusy} onClick={onClose}>
        {words.cancel}
      </Button>
      <Button type="submit" form={formId} variant="dark" disabled={isBusy}>
        {words.save}
      </Button>
    </>
  );
}

/** Beside the list, so it stays in view; the keyboard goes to it and back again. */
function Panel(props: FrameProps) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    panel.current?.focus();
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);
  useLeaveWarning(props.isTyped);
  return (
    <section ref={panel} tabIndex={-1} aria-label={props.title} className="min-w-0">
      <Card title={props.title} description={words.body}>
        <div className="space-y-4">
          {props.children}
          <div className="flex justify-end gap-2">
            <Buttons {...props} />
          </div>
        </div>
      </Card>
    </section>
  );
}

export function EditorFrame(props: FrameProps) {
  const isDesktop = useMediaQuery(DESKTOP);
  const { title, isBusy, isTyped, onClose, children } = props;
  if (isDesktop) return <Panel {...props} />;
  return (
    <Dialog
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen && (!isTyped || window.confirm(words.discard))) onClose();
      }}
      title={title}
      description={words.body}
      isLocked={isBusy}
      footer={<Buttons {...props} />}
    >
      {children}
    </Dialog>
  );
}
