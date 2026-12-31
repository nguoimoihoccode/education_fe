import { cva, type VariantProps } from 'class-variance-authority';

export const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50 [&>svg]:pointer-events-none [&>svg]:size-3',
  {
    variants: {
      variant: {
        default: 'bg-ui-primary text-ui-primary-fg',
        secondary: 'bg-ui-secondary text-ui-secondary-fg',
        destructive: 'bg-ui-destructive text-ui-destructive-fg',
        outline: 'border-ui-border text-ui-fg',
        success: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600',
        warning: 'border-amber-500/40 bg-amber-500/10 text-amber-600',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export type BadgeVariantProps = VariantProps<typeof badgeVariants>;
