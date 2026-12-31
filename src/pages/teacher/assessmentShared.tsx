import { useEffect, useState, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { assessmentApi } from '@/api/assessment.api';
import { assessmentLabel, unitsToPoints } from './assessmentScores';
import { usePrivateArtifactUrl } from './usePrivateArtifactUrl';
import { Button, Card, CardContent } from '@/components/ui/shadcn';
import { message } from './assessmentMessages';

const fieldLabels: Record<string, string> = {
  questionKey: 'Câu', kind: 'Dạng câu', prompt: 'Đề bài', maxUnits: 'Điểm tối đa', earnedUnits: 'Điểm đạt',
  criteria: 'Tiêu chí', answerKey: 'Đáp án', options: 'Lựa chọn', text: 'Nội dung', feedback: 'Nhận xét',
  evidence: 'Bằng chứng', source: 'Nguồn', observationState: 'Trạng thái đọc', maxScoreUnits: 'Tổng điểm',
  examCode: 'Mã đề', subject: 'Môn', grade: 'Khối', declaredExamPageCount: 'Số trang đề', pointScale: 'Đơn vị điểm',
  questions: 'Câu hỏi', gradingDefaults: 'Quy tắc chấm chung', acceptedAnswerForms: 'Dạng trả lời được chấp nhận',
  description: 'Mô tả', levels: 'Mức đạt', pointsUnits: 'Điểm', selectedOptionId: 'Lựa chọn đã đọc',
  scoringPolicy: 'Quy tắc tính điểm', unitsPerCorrect: 'Điểm mỗi mệnh đề đúng',
  unitsByCorrectCount: 'Điểm theo số mệnh đề đúng', blankScoreUnits: 'Điểm bỏ trống',
  carryForwardErrorPolicy: 'Lỗi kéo theo', statements: 'Mệnh đề', ambiguityCodes: 'Dấu hiệu cần kiểm tra',
  selectedOptionIdLabel: 'Nhãn lựa chọn', confidence: 'Độ tin cậy', reason: 'Lý do', rationale: 'Diễn giải',
  level: 'Mức', levelsDescription: 'Mô tả mức', criteriaDescription: 'Mô tả tiêu chí',
};
const hiddenKeys = new Set(['id', 'runId', 'answerRevisionId', 'sourceRegionIds', 'sourceTokenRefs', 'schemaVersion', 'inputManifest', 'contentHash', 'questionContentHash', 'gradingSpecHash', 'pointScale']);
const unitKeys = new Set(['maxUnits', 'earnedUnits', 'pointsUnits', 'maxScoreUnits', 'blankScoreUnits', 'unitsPerCorrect']);

function scalarText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  return typeof value === 'string' ? assessmentLabel(value) : String(value);
}

/**
 * Renders a grading result / exam document as a readable key-value tree.
 * Everything is min-w-0 + wrap-anywhere so long rubric text never clips the
 * narrow review column on desktop or mobile.
 */
export function Content({ value, depth = 0 }: { value: unknown; depth?: number }) {
  if (value === null || value === undefined || value === '') {
    return <span className="text-ui-muted-fg">Chưa có dữ liệu</span>;
  }
  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-ui-muted-fg">—</span>;
    const allScalar = value.every(item => item === null || typeof item !== 'object');
    if (allScalar) return <span className="break-words [overflow-wrap:anywhere]">{value.map(scalarText).join(', ')}</span>;
    return (
      <ul className="min-w-0 space-y-2">
        {value.map((item, index) => (
          <li key={index} className="min-w-0">
            {depth > 0
              ? <div className="min-w-0 rounded-md border border-ui-border bg-ui-muted/30 p-2.5"><Content value={item} depth={depth + 1} /></div>
              : <Content value={item} depth={depth + 1} />}
          </li>
        ))}
      </ul>
    );
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([key]) => !hiddenKeys.has(key));
    if (!entries.length) return <span className="text-ui-muted-fg">—</span>;
    return (
      <dl className="min-w-0 space-y-1.5 text-sm">
        {entries.map(([key, raw]) => {
          const label = fieldLabels[key] || key;
          const complex = raw !== null && typeof raw === 'object';
          const display = unitKeys.has(key) && typeof raw === 'number'
            ? String(unitsToPoints(raw))
            : key === 'unitsByCorrectCount' && Array.isArray(raw)
              ? raw.map(n => unitsToPoints(Number(n))).join(', ')
              : raw;
          if (complex) {
            return (
              <div key={key} className="min-w-0 space-y-1 pt-0.5">
                <dt className="text-xs font-medium uppercase tracking-wide text-ui-muted-fg">{label}</dt>
                <dd className="min-w-0"><Content value={display} depth={depth + 1} /></dd>
              </div>
            );
          }
          return (
            <div key={key} className="grid min-w-0 grid-cols-[minmax(84px,112px)_minmax(0,1fr)] gap-x-3">
              <dt className="pt-0.5 text-xs font-medium text-ui-muted-fg">{label}</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{scalarText(display)}</dd>
            </div>
          );
        })}
      </dl>
    );
  }
  return <span className="break-words [overflow-wrap:anywhere]">{scalarText(value)}</span>;
}

/** Native select styled with the ui-* tokens (reliable in forms and tests). */
export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        'h-9 w-full rounded-md border border-ui-input bg-ui-bg px-2.5 text-sm text-ui-fg outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ui-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
    />
  );
}

export function EvidenceLink({ assessmentId, assetId }: { assessmentId: string; assetId: string }) {
  const [url, setUrl] = usePrivateArtifactUrl();
  const [error, setError] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setError('');
          void assessmentApi.access(assessmentId, assetId).then(result => setUrl(result.url)).catch(e => setError(message(e)));
        }}
      >
        Lấy liên kết bản gốc riêng tư
      </Button>
      {url && <a className="text-sm font-medium text-ui-primary underline-offset-4 hover:underline" href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Mở bản gốc riêng tư</a>}
      {error && <p role="alert" className="text-sm text-ui-destructive">{error}</p>}
    </div>
  );
}

/**
 * Keyboard shortcuts for the grading workspace, ignored while typing in a form field:
 * N = next submission needing attention, [ = previous submission, ] = next submission.
 */
export function AssessmentShortcuts({ nextAttentionId, onOpen, prevId, nextId }: {
  nextAttentionId?: string;
  onOpen: (submissionId: string) => void;
  prevId?: string;
  nextId?: string;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if ((event.key === 'n' || event.key === 'N') && nextAttentionId) { event.preventDefault(); onOpen(nextAttentionId); }
      else if (event.key === '[' && prevId) { event.preventDefault(); onOpen(prevId); }
      else if (event.key === ']' && nextId) { event.preventDefault(); onOpen(nextId); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nextAttentionId, onOpen, prevId, nextId]);
  return null;
}

/** Small helper for inline stat blocks. */
export function StatCard({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <Card className="gap-0 py-3">
      <CardContent className="flex items-center gap-3 px-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-md border border-ui-border bg-ui-muted text-ui-fg">{icon}</span>
        <div className="flex flex-col leading-tight">
          <strong className="text-lg">{value}</strong>
          <span className="text-xs text-ui-muted-fg">{label}</span>
        </div>
      </CardContent>
    </Card>
  );
}
