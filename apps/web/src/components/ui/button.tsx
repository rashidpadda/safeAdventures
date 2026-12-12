import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'border border-gold/60 bg-brand-500 text-white hover:border-gold hover:bg-brand-700 hover:shadow-glow',
        cta: 'bg-cta text-jet hover:bg-cta-hover',
        outline: 'border border-sand-300 bg-surface text-ink hover:bg-sand-100',
        ghost: 'bg-transparent text-inherit hover:bg-white/10',
        whatsapp: 'bg-[#25D366] text-jet hover:bg-[#1fb857]',
        light: 'border border-white/40 bg-white/10 text-white backdrop-blur hover:bg-white/20',
      },
      size: {
        md: 'h-11 px-5 text-sm',
        sm: 'h-9 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
