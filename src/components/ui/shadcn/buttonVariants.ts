import { cva, type VariantProps } from 'class-variance-authority';

/** Flat button variants backed by the namespaced `ui-*` tokens. */
export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-ui-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  {
    variants: {
      variant: {
        default: 'bg-ui-primary text-ui-primary-fg hover:bg-ui-primary/90',
        destructive: 'bg-ui-destructive text-ui-destructive-fg hover:bg-ui-destructive/90',
        outline: 'border border-ui-border bg-transparent hover:bg-ui-accent hover:text-ui-accent-fg',
        secondary: 'bg-ui-secondary text-ui-secondary-fg hover:bg-ui-secondary/80',
        ghost: 'hover:bg-ui-accent hover:text-ui-accent-fg',
        link: 'text-ui-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 gap-1.5 px-3 text-xs',
        lg: 'h-10 px-6',
        icon: 'size-9',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
