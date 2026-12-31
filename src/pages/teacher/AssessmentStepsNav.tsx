import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AssessmentStep } from './assessmentSteps';

/** Horizontal stepper shown at the top of the run overview. */
export function AssessmentSteps({ steps, onSelect }: { steps: AssessmentStep[]; onSelect?: (step: AssessmentStep) => void }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-label="Các bước của đợt chấm">
      {steps.map((step, index) => {
        const current = step.state === 'current';
        const done = step.state === 'done';
        return (
          <li key={step.id} aria-current={current ? 'step' : undefined}>
            <button
              type="button"
              onClick={() => (onSelect ? onSelect(step) : document.getElementById(step.target)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))}
              className={cn(
                'flex h-full w-full items-start gap-2.5 rounded-lg border bg-ui-card px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50',
                current ? 'border-ui-primary bg-ui-primary/5' : 'border-ui-border hover:bg-ui-accent',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold',
                  done
                    ? 'border-transparent bg-ui-primary text-ui-primary-fg'
                    : current
                      ? 'border-ui-primary text-ui-primary'
                      : 'border-ui-border text-ui-muted-fg',
                )}
              >
                {done ? <Check className="size-3.5" /> : index + 1}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <strong className="text-xs font-semibold leading-snug">{step.label}</strong>
                <small className="break-words text-[0.7rem] leading-snug text-ui-muted-fg">{step.detail}</small>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
