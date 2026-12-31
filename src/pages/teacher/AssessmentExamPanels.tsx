import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, FileCheck2 } from 'lucide-react';
import { assessmentApi } from '@/api/assessment.api';
import type { Assessment, ExamVersion } from '@/types/assessment.types';
import { Alert, AlertDescription, Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@/components/ui/shadcn';
import { Content, EvidenceLink } from './assessmentShared';
import { ExamKeyEditor } from './ExamKeyEditor';
import { quickReview } from './examQuickReview';

function ExamWordSource({ assessmentId, jobId, assetId, canAccessEvidence }: { assessmentId: string; jobId: string; assetId: string; canAccessEvidence: boolean }) {
  const [open, setOpen] = useState(false);
  const imported = useQuery({
    queryKey: ['assessments', assessmentId, 'exam-import', jobId],
    queryFn: () => assessmentApi.examImportStatus(assessmentId, jobId),
    enabled: open,
  });
  return (
    <details
      className="rounded-md border border-ui-border bg-ui-muted/40 px-3 py-2 text-sm"
      onToggle={event => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">Đối chiếu nội dung từ file Word</summary>
      <div className="mt-2 space-y-2">
        {canAccessEvidence && <EvidenceLink assessmentId={assessmentId} assetId={assetId} />}
        {imported.isError && <p role="alert" className="text-ui-destructive">Chưa tải được nội dung nguồn.</p>}
        {open && imported.isPending && <p role="status" className="text-ui-muted-fg">Đang tải nội dung nguồn…</p>}
        {Object.entries(imported.data?.source ?? {}).map(([sourceId, text]) => (
          <details key={sourceId} className="rounded border border-ui-border bg-ui-bg px-2 py-1.5">
            <summary className="cursor-pointer text-xs font-medium">Câu {sourceId.replace(/^docx-/, '')}</summary>
            <p className="mt-1 whitespace-pre-wrap text-sm">{text}</p>
          </details>
        ))}
      </div>
    </details>
  );
}

export function ExamPanel({ assessment: a, version, busy, run }: {
  assessment: Assessment;
  version: ExamVersion;
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [checked, setChecked] = useState(false);
  const [approvalNotice, setApprovalNotice] = useState('');
  const officialSource = a.examImports?.find(item => item.jobId === version.sourceImportJobId || item.versionId === version.id);
  const canProcess = a.capabilities.canProcess !== false;
  const reviewable = version.state === 'draft' && !!a.capabilities.canReview && canProcess && !a.archivedAt;
  const quick = reviewable ? quickReview(version, officialSource, a.maxScoreUnits) : null;
  const impact = useQuery({
    queryKey: ['assessments', a.id, 'exam-impact', version.id],
    queryFn: () => assessmentApi.examImpact(a.id, version.id),
    enabled: reviewable && (checked || !!quick?.eligible),
  });
  const impactNotice = !!impact.data?.submissionCount && (
    <p role="status" className="text-sm text-ui-muted-fg">
      Mã đề {version.examCode} đang gắn với {impact.data.submissionCount} bài. Khi duyệt, các bài chưa ghi sổ điểm sẽ được đọc và chấm lại theo đáp án này; bài đã ghi sổ điểm giữ nguyên.
    </p>
  );
  const approve = () => void run(async () => {
    const result = await assessmentApi.approveExam(a.id, version);
    const count = result?.jobIds?.length ?? 0;
    setApprovalNotice(count ? `Đã duyệt. ${count} bài được đưa vào chấm lại theo đáp án mới.` : 'Đã duyệt. Không có bài nào cần chấm lại.');
  });
  const stateVariant = version.state === 'approved' ? 'success' : version.state === 'draft' ? 'warning' : 'secondary';
  const stateLabel = version.state === 'approved' ? 'Đã duyệt' : version.state === 'draft' ? 'Chờ duyệt' : 'Bản cũ';

  return (
    <div className="space-y-3">
      {quick && (
        <Card role="region" aria-label={`Duyệt nhanh mã đề ${version.examCode}`} className="gap-3 py-4">
          <CardHeader className="gap-1">
            <CardTitle className="flex items-center gap-2 text-base"><FileCheck2 className="size-4" aria-hidden="true" />Duyệt nhanh mã đề {version.examCode}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>{quick.summary}</p>
            {quick.choiceKeys && <p>Đáp án trắc nghiệm: {quick.choiceKeys}</p>}
            {quick.trueFalseKeys && <p>Đáp án đúng/sai: {quick.trueFalseKeys}</p>}
            {quick.eligible ? (
              <>
                <p className="text-ui-muted-fg">File Word đọc ra không có cảnh báo, tổng điểm khớp và câu nào cũng có đáp án hoặc tiêu chí. Hãy so nhanh dòng đáp án trên với file của bạn.</p>
                {impactNotice}
                <Button disabled={busy} onClick={approve}>Đúng với file, duyệt mã {version.examCode}</Button>
              </>
            ) : (
              <>
                <Alert variant="warning"><AlertDescription>Chưa duyệt nhanh được. Hãy mở mã đề bên dưới để kiểm tra từng câu.</AlertDescription></Alert>
                <ul className="list-disc space-y-1 pl-5 text-sm">{quick.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
              </>
            )}
          </CardContent>
        </Card>
      )}
      <details id={`exam-version-${version.id}`} className="group rounded-lg border border-ui-border bg-ui-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium">
          <span className="flex items-center gap-2">
            <ChevronDown className="size-4 text-ui-muted-fg transition-transform group-open:rotate-180" aria-hidden="true" />
            Mã đề {version.examCode}{version.versionNumber ? ` · Phiên bản ${version.versionNumber}` : ''}
          </span>
          <Badge variant={stateVariant}>{stateLabel}</Badge>
        </summary>
        <div className="space-y-3 border-t border-ui-border px-4 py-3 text-sm">
          {officialSource && <ExamWordSource assessmentId={a.id} jobId={officialSource.jobId} assetId={officialSource.assetId} canAccessEvidence={canProcess} />}
          <Content value={version.document} />
          {a.capabilities.canReview && !a.archivedAt && (
            <details className="rounded-md border border-ui-border bg-ui-muted/40 px-3 py-2">
              <summary className="cursor-pointer font-medium">Sửa đáp án và thang điểm</summary>
              <div className="mt-2">
                <ExamKeyEditor key={version.gradingSpecHash} document={version.document} busy={busy} save={document => void run(() => assessmentApi.draftExam(a.id, version.examCode, document, version.id))} />
              </div>
            </details>
          )}
          {reviewable && (
            <div className="space-y-2 rounded-md border border-ui-border p-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-ui-primary" checked={checked} onChange={e => setChecked(e.target.checked)} />
                <span>Tôi đã kiểm tra nội dung, đáp án và thang điểm mã đề này</span>
              </label>
              {checked && impactNotice}
              <Button disabled={busy || !checked} onClick={approve}>Duyệt đáp án mã {version.examCode}</Button>
            </div>
          )}
          {version.state === 'draft' && !!a.capabilities.canReview && !canProcess && !a.archivedAt && (
            <p role="status" className="text-sm text-ui-muted-fg">Phạm vi đang tạm dừng nên chưa thể duyệt đáp án để chấm lại; bạn vẫn có thể lưu bản nháp đáp án.</p>
          )}
        </div>
      </details>
      {approvalNotice && <p role="status" className="text-sm text-ui-fg">{approvalNotice}</p>}
    </div>
  );
}
