'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';
import { videoSrc } from '@/lib/media';
import { useReducedMotionPref } from './device';

/**
 * Muted looping background video with a poster. Plays only while on screen; with reduced motion
 * or Save-Data the poster stays as a still image.
 */
export function BackgroundVideo({
  name,
  className,
  eager = false,
}: {
  /** Library video name in public/videos (with a .jpg poster of the same name), or an https MP4 link. */
  name: string;
  className?: string;
  eager?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotionPref();
  const { src, poster } = videoSrc(name);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    if (reduce || saveData) {
      video.pause();
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          if (video.preload === 'none') video.preload = 'auto';
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [reduce, src]);
  return (
    <video
      key={src}
      ref={ref}
      className={cn('h-full w-full object-cover', className)}
      poster={poster}
      muted
      loop
      playsInline
      autoPlay={eager && !reduce}
      preload={eager ? 'auto' : 'none'}
      aria-hidden
      tabIndex={-1}
    >
      <source src={src} type="video/mp4" />
    </video>
  );
}

/** Full-screen video lightbox with controls. */
export function VideoLightbox({
  open,
  onOpenChange,
  name,
  label,
  closeLabel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  label: string;
  closeLabel: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm data-[state=open]:animate-[fade-in_0.3s_ease-out]" />
        <Dialog.Content className="fixed inset-0 z-[71] grid place-items-center p-4 outline-none">
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          <Dialog.Description className="sr-only">{label}</Dialog.Description>
          <video
            className="max-h-[85vh] w-full max-w-6xl rounded-2xl border border-desert-gold/40 shadow-glow"
            src={videoSrc(name).src}
            poster={videoSrc(name).poster}
            controls
            autoPlay
            playsInline
          />
          <Dialog.Close
            className="absolute end-4 top-4 grid h-12 w-12 place-items-center rounded-full bg-white/10 text-white backdrop-blur hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-desert-gold"
            aria-label={closeLabel}
          >
            <X aria-hidden />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
