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
};
const hiddenKeys = new Set(['id', 'runId', 'answerRevisionId', 'sourceRegionIds', 'sourceTokenRefs', 'schemaVersion', 'inputManifest', 'contentHash', 'questionContentHash', 'gradingSpecHash', 'pointScale']);
const unitKeys = new Set(['maxUnits', 'earnedUnits', 'pointsUnits', 'maxScoreUnits', 'blankScoreUnits', 'unitsPerCorrect']);

export function Content({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="text-ui-muted-fg">Chưa có dữ liệu</span>;
  if (Array.isArray(value)) return <ul className="list-disc space-y-1 pl-5">{value.map((v, i) => <li key={i}><Content value={v} /></li>)}</ul>;
  if (typeof value === 'object') return <dl className="space-y-1 border-l-2 border-ui-border pl-3 text-sm">{Object.entries(value).filter(([key]) => !hiddenKeys.has(key)).map(([k, v]) => (
    <div key={k} className="grid gap-0.5 sm:grid-cols-[minmax(120px,180px)_1fr]">
      <dt className="text-xs font-medium text-ui-muted-fg">{fieldLabels[k] || k}</dt>
      <dd className="whitespace-pre-wrap break-words">
        {unitKeys.has(k) && typeof v === 'number'
          ? unitsToPoints(v)
          : k === 'unitsByCorrectCount' && Array.isArray(v)
            ? v.map(n => unitsToPoints(Number(n))).join(', ')
            : <Content value={v} />}
      </dd>
    </div>
  ))}</dl>;
  return <span>{typeof value === 'string' ? assessmentLabel(value) : String(value)}</span>;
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
