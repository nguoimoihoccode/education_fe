import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { assessmentApi } from '@/api/assessment.api';
import type { AssessmentSubmission } from '@/types/assessment.types';
import { Button } from '@/components/ui/shadcn';

export function ExternalTextReview({ assessmentId, submission, busy, run }: {
  assessmentId: string;
  submission: AssessmentSubmission;
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const processing = ['queued', 'running'].includes(submission.processingState);
  const preview = useQuery({
    queryKey: ['assessments', assessmentId, 'external-text', submission.id, submission.inputRevision],
    queryFn: () => assessmentApi.externalTextPreview(assessmentId, submission.id),
    enabled: open && !processing,
  });
  const items = preview.data?.items ?? [];
  const approved = items.filter(item => selected[item.questionKey] === item.hash);
  return <details className="rounded-lg border border-ui-border bg-ui-card px-4 py-3" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary className="cursor-pointer text-sm font-medium">Kiểm tra nội dung trước khi gửi chấm tự luận</summary>
    <div className="mt-2 space-y-2 text-sm">
    {processing ? <>
      <p role="status">Bài đang chờ xử lý hoặc kiểm tra kết quả.</p>
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void run(async () => {
        await assessmentApi.revokeExternalText(assessmentId, submission);
        setSelected({});
      })}>Chặn các lượt gửi chưa bắt đầu</Button>
    </> : <>
      {open && preview.isPending && <p role="status" className="text-ui-muted-fg">Đang tải nội dung gửi…</p>}
      {preview.isError && <p role="alert" className="text-ui-destructive">Không tải được nội dung để kiểm tra.</p>}
      {preview.data && !items.length && <p className="text-ui-muted-fg">Chưa có câu tự luận đủ điều kiện gửi.</p>}
      {!!items.length && <form className="space-y-2" onSubmit={event => {
        event.preventDefault();
        if (!approved.length || preview.data?.inputRevision !== submission.inputRevision) return;
        const hashes = Object.fromEntries(approved.map(item => [item.questionKey, item.hash]));
        void run(async () => {
          await assessmentApi.releaseExternalText(assessmentId, submission.id, submission.inputRevision, hashes);
          setSelected({});
        });
      }}>
        <p>Chỉ chọn các câu bạn đã đọc toàn bộ nội dung bên dưới và xác nhận không còn thông tin có thể nhận diện học sinh.</p>
        {items.map(item => <fieldset key={item.questionKey} className="space-y-1.5 rounded-md border border-ui-border bg-ui-bg p-3">
          <legend>Câu {item.questionKey}</legend>
          <p style={{ whiteSpace: 'pre-wrap' }}>{item.payload.answer}</p>
          {item.payload.criteria.map(criterion => <p key={criterion.id} style={{ whiteSpace: 'pre-wrap' }}>{criterion.description}</p>)}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-ui-primary" checked={selected[item.questionKey] === item.hash} disabled={busy}
            onChange={event => {
              const checked = event.target.checked;
              setSelected(old => ({ ...old, [item.questionKey]: checked ? item.hash : '' }));
            }} /> Tôi đã kiểm tra nội dung gửi của câu {item.questionKey}</label>
        </fieldset>)}
        <Button disabled={busy || !approved.length || preview.isFetching}>Cho phép gửi {approved.length} câu</Button>
      </form>}
    </>}
    </div>
  </details>;
}
