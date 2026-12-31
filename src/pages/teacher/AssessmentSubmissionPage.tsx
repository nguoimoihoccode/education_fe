import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, ChevronLeft, ChevronRight, FileText, Images, ListChecks } from 'lucide-react';
import { assessmentApi } from '@/api/assessment.api';
import type { AssessmentSubmission } from '@/types/assessment.types';
import {
  Alert, AlertDescription, Badge, Button, Card, CardContent, CardHeader, CardTitle,
  Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, Kbd, KbdGroup, Skeleton,
  Tabs, TabsContent, TabsList, TabsTrigger,
} from '@/components/ui/shadcn';
import { AssessmentEvidence } from './AssessmentEvidence';
import { SubmissionReviewPanel } from './SubmissionReviewPanel';
import { nextAttentionAfter, useAssessmentRun } from './assessmentRunData';
import { AssessmentShortcuts, EvidenceLink } from './assessmentShared';
import { jobFailureMessage, message } from './assessmentMessages';
import { assessmentLabel } from './assessmentScores';

export default function AssessmentSubmissionPage() {
  const { assessmentId = '', submissionId = '' } = useParams();
  return <AssessmentSubmissionView key={`${assessmentId}:${submissionId}`} id={assessmentId} sid={submissionId} />;
}

function AssessmentSubmissionView({ id, sid }: { id: string; sid: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pageId, setPageId] = useState('');
  const data = useAssessmentRun(id);
  const { a, rows, students, needsExamReview, writable, jobs } = data;
  const submissionQuery = useQuery({
    queryKey: ['assessments', id, 'submission', sid],
    queryFn: () => assessmentApi.submission(id, sid),
    refetchInterval: query => {
      const row = query.state.data;
      return !row || ['queued', 'running'].includes(row.processingState) || !!row.uploads?.some(asset => asset.state === 'uploading' || asset.state === 'verifying') ? 5000 : false;
    },
  });
  const s = submissionQuery.data;

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await action(); await qc.invalidateQueries({ queryKey: ['assessments'] }); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  };

  if (!a || !data.submissions.data) {
    if (data.detail.isError || data.submissions.isError) {
      return (
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10">
          <Alert variant="destructive"><AlertDescription>Không tải được đợt chấm. Vui lòng thử lại.</AlertDescription></Alert>
        </main>
      );
    }
    return (
      <main className="mx-auto w-full max-w-6xl space-y-3 px-4 py-8 sm:px-6 lg:px-10">
        <p role="status" className="text-sm text-ui-muted-fg">Đang mở bài…</p>
        <Skeleton className="h-10 w-1/2" /><Skeleton className="h-64 w-full" />
      </main>
    );
  }

  const orderedIds = rows.map(row => row.id);
  const position = orderedIds.indexOf(sid);
  const previousId = position > 0 ? orderedIds[position - 1] : '';
  const nextId = position >= 0 ? (orderedIds[position + 1] ?? '') : (orderedIds[0] ?? '');
  const nextAttentionCandidate = nextAttentionAfter(rows, sid);
  const nextAttention = nextAttentionCandidate && nextAttentionCandidate !== sid ? nextAttentionCandidate : '';
  const open = (submissionId: string) => navigate(`/teaching/assessments/${id}/submissions/${submissionId}`);
  const examError = needsExamReview.get(sid)?.code;
  // A failed job for the current input revision: show why and let the teacher retry
  // right here (BUG-QT-17 — the workspace used to be a dead-end for layout stops).
  const failedJob = s
    ? jobs.find(job => job.submissionId === sid && job.state === 'failed' && (job.inputRevision === undefined || job.inputRevision === s.inputRevision))
    : undefined;

  return (
    <main className="mx-auto w-full max-w-[1500px] px-4 py-6 pb-16 sm:px-6 lg:px-8">
      <header className="mb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-ui-muted-fg">
            <Link to={`/teaching/assessments/${id}`}><ArrowLeft aria-hidden="true" />Về đợt chấm</Link>
          </Button>
          <span className="hidden items-center gap-1.5 text-xs text-ui-muted-fg sm:flex">
            Phím tắt: <KbdGroup><Kbd>N</Kbd> bài cần xem · <Kbd>[</Kbd> trước · <Kbd>]</Kbd> tiếp</KbdGroup>
          </span>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">Kiểm tra bài: {s?.displayName || 'Chưa xác định học sinh'}</h1>
            {s && <Badge variant={s.publication?.state === 'active' ? 'success' : s.reviewApproved ? 'default' : 'secondary'}>{s.publication?.state === 'active' ? 'Đã ghi sổ điểm' : s.reviewApproved ? 'Đã duyệt' : assessmentLabel(s.processingState)}</Badge>}
            {!writable && <Badge variant="secondary">Đợt chấm đã lưu trữ</Badge>}
          </div>
          <nav className="flex flex-wrap items-center gap-1.5" aria-label="Chuyển bài học sinh">
            <Button type="button" variant="outline" size="sm" disabled={busy || !previousId} onClick={() => previousId && open(previousId)}>
              <ChevronLeft aria-hidden="true" />Bài trước
            </Button>
            <span className="min-w-20 text-center text-xs font-medium text-ui-muted-fg" aria-live="polite">{position >= 0 ? `Bài ${position + 1}/${orderedIds.length}` : 'Bài ngoài danh sách đang lọc'}</span>
            <Button type="button" variant="outline" size="sm" disabled={busy || !nextId} onClick={() => nextId && open(nextId)}>
              Bài tiếp<ChevronRight aria-hidden="true" />
            </Button>
            {nextAttention && <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => open(nextAttention)}>Bài cần xem tiếp theo</Button>}
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => navigate(`/teaching/assessments/${id}`)}>Đóng bài</Button>
            <AssessmentShortcuts nextAttentionId={nextAttention} onOpen={open} prevId={previousId} nextId={nextId} />
          </nav>
        </div>
      </header>

      {error && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle aria-hidden="true" />
          <AlertDescription className="flex w-full items-start justify-between gap-3">
            <span>{error}</span>
            <Button variant="ghost" size="sm" onClick={() => setError('')}>Đóng</Button>
          </AlertDescription>
        </Alert>
      )}

      {failedJob && (
        <Alert variant="destructive" className="mb-4">
          <AlertCircle aria-hidden="true" />
          <AlertDescription className="flex w-full flex-wrap items-center justify-between gap-3">
            <span>Xử lý thất bại: {jobFailureMessage(failedJob.lastErrorCode)}</span>
            {writable && a.capabilities.canProcess && (
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void run(() => assessmentApi.retry(id, failedJob.id))}>Thử lại công việc</Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {submissionQuery.isError ? (
        <Alert variant="destructive"><AlertDescription>Không tải được nội dung bài. Chưa thể xác nhận kiểm tra.</AlertDescription></Alert>
      ) : !s ? (
        <p role="status" className="text-sm text-ui-muted-fg">Đang mở bài…</p>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.12fr)_minmax(380px,0.88fr)] xl:grid-cols-[minmax(0,1.15fr)_minmax(420px,0.85fr)]">
          <div className="min-w-0 lg:sticky lg:top-[4.5rem]">
            <SubmissionEvidencePane assessmentId={id} submission={s} canProcess={!!a.capabilities.canReview && !a.archivedAt && a.capabilities.canProcess !== false} canAccessEvidence={a.capabilities.canProcess !== false} busy={busy} run={run} pageId={pageId} setPageId={setPageId} />
          </div>
          <div className="min-w-0 space-y-3 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto lg:pb-4 lg:pr-1">
            <SubmissionReviewPanel assessment={a} submission={s} roster={students} examError={examError} run={run} busy={busy} />
          </div>
        </div>
      )}
    </main>
  );
}

function SubmissionEvidencePane({ assessmentId, submission: s, canProcess, canAccessEvidence, busy, run, pageId, setPageId }: {
  assessmentId: string;
  submission: AssessmentSubmission;
  canProcess: boolean;
  canAccessEvidence: boolean;
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
  pageId: string;
  setPageId: (id: string) => void;
}) {
  const pages = s.pages ?? [];
  const activePage = pages.find(page => page.id === pageId) ?? pages[0];
  return (
    <Card className="gap-3 py-4">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="grid size-7 place-items-center rounded-md border border-ui-border bg-ui-muted text-ui-primary" aria-hidden="true"><Images className="size-4" /></span>
          Trang bài và bằng chứng
        </CardTitle>
        {activePage && <Badge variant="secondary">Trang {activePage.sourcePageNumber || 1} — {activePage.pageRole || 'Chưa phân loại'}</Badge>}
      </CardHeader>
      <CardContent className="space-y-3">
        {!canAccessEvidence && !!pages.length && (
          <Alert variant="warning" role="status"><AlertDescription>Liên kết ảnh bằng chứng tạm khóa khi đợt thí điểm đang tạm dừng.</AlertDescription></Alert>
        )}
        {pages.length ? (
          <Tabs value={activePage?.id ?? ''} onValueChange={setPageId}>
            <TabsList className="w-full justify-start overflow-x-auto">
              {pages.map(page => <TabsTrigger key={page.id} value={page.id}>Trang {page.sourcePageNumber || 1}</TabsTrigger>)}
            </TabsList>
            {pages.map(page => (
              <TabsContent key={page.id} value={page.id} className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-sm text-ui-muted-fg"><FileText className="size-4" aria-hidden="true" />Trang {page.sourcePageNumber || 1} — {page.pageRole || 'Chưa phân loại'}</p>
                  {canAccessEvidence && <EvidenceLink assessmentId={assessmentId} assetId={page.assetId} />}
                </div>
                {canAccessEvidence && (
                  <AssessmentEvidence assessmentId={assessmentId} page={page} inputRevision={s.inputRevision} editable={canProcess} busy={busy} run={run} />
                )}
                {!!page.regions?.length && (
                  <div className="rounded-lg border border-ui-border bg-ui-bg p-3">
                    <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ui-muted-fg"><ListChecks className="size-3.5" aria-hidden="true" />Vùng đã đọc trên trang</p>
                    <ul className="space-y-1 text-xs text-ui-muted-fg">
                      {page.regions.map(region => <li key={region.id}>{region.text || 'Vùng hình hoặc bảng: xem bản gốc để đối chiếu'}</li>)}
                    </ul>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><FileText aria-hidden="true" /></EmptyMedia>
              <EmptyTitle>Chưa có trang bài</EmptyTitle>
              <EmptyDescription>Bài làm chưa có trang nào được tải lên hoặc xử lý xong.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardContent>
    </Card>
  );
}
