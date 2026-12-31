import { cn } from '@/lib/utils';
import type { AssessmentStep } from './assessmentSteps';

export function AssessmentSteps({ steps, onSelect }: { steps: AssessmentStep[]; onSelect?: (step: AssessmentStep) => void }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5" aria-label="Các bước của đợt chấm">
      {steps.map((step, index) => (
        <li key={step.id} aria-current={step.state === 'current' ? 'step' : undefined}>
          <button
            type="button"
            onClick={() => (onSelect ? onSelect(step) : document.getElementById(step.target)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }))}
            className={cn(
              'flex h-full w-full items-center gap-2 rounded-md border bg-ui-card px-3 py-2 text-left transition-colors hover:bg-ui-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-ring/50',
              step.state === 'current' ? 'border-ui-primary' : 'border-ui-border',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold',
                step.state === 'done' ? 'border-transparent bg-ui-primary text-ui-primary-fg' : 'border-ui-border text-ui-muted-fg',
              )}
            >
              {step.state === 'done' ? '✓' : index + 1}
            </span>
            <span className="flex min-w-0 flex-col">
              <strong className="text-xs font-semibold">{step.label}</strong>
              <small className="break-words text-[0.7rem] text-ui-muted-fg">{step.detail}</small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
