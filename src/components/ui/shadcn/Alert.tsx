import * as React from 'react';
import { cn } from '@/lib/utils';

export type AlertProps = React.ComponentProps<'div'> & {
  variant?: 'default' | 'destructive' | 'warning' | 'success';
};

const alertTone: Record<NonNullable<AlertProps['variant']>, string> = {
  default: 'border-ui-border bg-ui-card text-ui-card-fg',
  destructive: 'border-ui-destructive/40 bg-ui-destructive/10 text-ui-fg',
  warning: 'border-amber-500/40 bg-amber-500/10 text-ui-fg',
  success: 'border-emerald-500/40 bg-emerald-500/10 text-ui-fg',
};

export function Alert({ className, variant = 'default', ...props }: AlertProps) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(
        'relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-lg border px-4 py-3 text-sm has-[>svg]:grid-cols-[1rem_1fr] has-[>svg]:gap-x-3 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current',
        alertTone[variant],
        className,
      )}
      {...props}
    />
  );
}

export function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn('col-start-2 min-h-4 font-medium tracking-tight', className)}
      {...props}
    />
  );
}

export function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn('col-start-2 grid justify-items-start gap-1 text-sm text-ui-muted-fg [&_p]:leading-relaxed', className)}
      {...props}
    />
  );
}
