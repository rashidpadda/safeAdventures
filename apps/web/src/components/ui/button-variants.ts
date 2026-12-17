import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Button look from the design boards. Class names only, so it can be unit tested without React.
 * Labels are 16px bold: white on terracotta is 3.7:1, which is AA only for large or bold-large text,
 * so the fill darkens to terracotta-deep on hover and for the `deep` tone when contrast matters.
 */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-[14px] text-base font-bold leading-none transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-terracotta text-white shadow-glow hover:bg-terracotta-deep',
        outline: 'border border-ink/80 bg-transparent text-ink hover:bg-stone',
        ghost: 'bg-transparent text-inherit hover:bg-ink/10',
        whatsapp: 'bg-whatsapp text-whatsapp-ink hover:bg-whatsapp-hover',
        dark: 'bg-ink text-white hover:bg-ink-deep',
        soft: 'bg-peach text-terracotta-deep hover:bg-stone',
        // Aliases so existing call sites keep compiling; removed in M13.
        cta: 'bg-terracotta text-white shadow-glow hover:bg-terracotta-deep',
        light: 'border border-white/40 bg-white/10 text-white backdrop-blur hover:bg-white/20',
      },
      size: {
        sm: 'h-11 px-4',
        md: 'h-12 px-6',
        lg: 'h-14 px-7',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
