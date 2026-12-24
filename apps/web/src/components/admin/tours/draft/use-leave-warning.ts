'use client';

import { useEffect } from 'react';
import { confirmLeave, setLeaveQuestion } from '@/components/admin/ui/leave-guard';
import { draftStrings } from './strings';

/**
 * Asks before unsaved changes are lost by a reload, closing the tab, a link or signing out. The browser's Back
 * button inside the app is not covered: the router gives no way to stop it.
 */
export function useLeaveWarning(isUnsaved: boolean) {
  useEffect(() => {
    if (!isUnsaved) return;
    setLeaveQuestion(draftStrings.leave);
    const onUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      // A link that opens beside this page leaves the draft where it is.
      if (!link || link.getAttribute('target') === '_blank') return;
      if (link.getAttribute('href')?.startsWith('#')) return;
      if (confirmLeave()) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('beforeunload', onUnload);
    // Capture, so it runs before the router follows the link.
    document.addEventListener('click', onClick, true);
    return () => {
      setLeaveQuestion(null);
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [isUnsaved]);
}
